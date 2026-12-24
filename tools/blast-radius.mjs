// Scores the blast radius of one change from its diff: low, medium or high,
// with the reasons (standards/factory.md §9, "Risk"). The score decides who
// must approve the merge. The rules are code, so every run scores the same
// diff the same way.
//
// Usage: node tools/blast-radius.mjs <owner/repo> <pr>             score a PR (gh pr diff)
//        node tools/blast-radius.mjs <owner/repo> <pr> --label     also set the risk:<score> label on the PR
//        node tools/blast-radius.mjs <owner/repo> --diff <file|->  score a diff from a file or stdin
//                                                                  (a land queue: git diff origin/main...HEAD)
//        add --json for the result as JSON, --target <name> when the repo is in no playbook
// The repo picks the target playbook; its `riskPaths` add target rules.
// Exit 0 with the score printed; exit 2 on bad input. Node built-ins only.

import { execFileSync } from 'node:child_process';
import { prDiff } from './pr-diff.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LEVELS = ['low', 'medium', 'high'];

/** Size limits. Above them a change is at least medium. */
export const LIMITS = { files: 15, lines: 400 };

/**
 * House rules: a changed path that matches is high. `when` limits a rule to
 * added (A), deleted (D) or any (undefined) files. `code` limits it to code
 * files: a test or a doc about auth is not an auth change. Matching ignores
 * case.
 */
export const HIGH = [
  { match: /^\.github\/workflows\//, when: 'A', why: 'adds a CI workflow' },
  { match: /^\.github\/(workflows|actions)\/|^\.(circleci|buildkite)\/|^\.gitlab-ci\.yml$|(^|\/)CODEOWNERS$|^\.github\/dependabot\.ya?ml$/, why: 'changes CI or repo automation' },
  { match: /(^|\/)migrations?\/|\.sql$/, code: true, why: 'changes a migration or schema' },
  { match: /(^|\/|[._-])(auth|oauth|sign-?in|sign-?up|login|passkeys?|sessions?)([/._-]|$)/, code: true, why: 'changes auth or sign-in' },
  { match: /(billing|payments?|stripe|checkout|entitlements?|subscriptions?|storekit|paywall|invoices?)/, code: true, why: 'changes payments or billing' },
  { match: /(secrets?|credentials?|keychain|keystore|private[-_]?key|\.env($|\.)|\.dev\.vars|\.(pem|p8|p12|key|keystore|jks|mobileprovision)$|(^|\/)certs?\/)/, why: 'touches keys or secrets' },
  { match: /(^|\/)(wrangler\.(toml|jsonc?)|vercel\.json|netlify\.toml|fly\.toml|Dockerfile|docker-compose\.ya?ml|\.dockerignore)$|\.tf$|(^|\/)(infra|terraform)\//, why: 'changes infra or deploy config' },
  { match: /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|bun\.lockb?|Package\.resolved|Cargo\.lock|Podfile\.lock|Gemfile\.lock|go\.sum|poetry\.lock|uv\.lock|gradle\.lockfile|libs\.versions\.toml)$/, why: 'changes a lockfile or dependency set' },
  { match: /(^|\/)(legal|terms|privacy[-_]?policy|tos|eula)([/._-]|$)|(^|\/)(LICENSE|NOTICE)(\.\w+)?$/, why: 'changes a legal text' },
  { match: /(^|\/)(app|pages|src\/routes|routes)\/(.*\/)?(page|route|index|\+page|\+server)\.(tsx?|jsx?|mdx?|svelte)$/, when: 'D', why: 'deletes a public route' },
];

/** Low-risk kinds of file. A change where every file is one of these is low. */
const KINDS = [
  ['changelog', /(^|\/)changelog\/|(^|\/)CHANGELOG(\.md)?$/],
  ['test', /(^|\/)(tests?|__tests__|spec|test-vectors|fixtures|[A-Za-z]+Tests)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.(go|py|rs)$|Tests?\.(swift|kt)$/],
  ['docs', /\.(md|mdx|txt|rst|adoc)$|(^|\/)docs\//],
  ['copy', /\.(xcstrings|strings|stringsdict)$|(^|\/)(strings|locales?|i18n|l10n)\/|(^|\/)strings\.xml$/],
];

/** User-visible surfaces and API. A code change here is medium. */
const UI = /\.(swift|kt|kts|tsx|jsx|vue|svelte|css|scss|html|xib|storyboard)$|(^|\/)(components|views?|screens?|ui|app|pages|res\/layout)\//;
const API = /(^|\/)(api|routes?|handlers?|server|worker|workers|endpoints?|graphql|rpc)(\/|\.|$)|openapi|\.proto$/;

/** Platforms, for the more-than-one-platform rule. */
const PLATFORMS = [
  ['ios', /(^|\/)(ios|iOS\w*|iPhone)\//],
  ['macos', /(^|\/)(macos|mac|macOS)\//],
  ['watch', /(^|\/)(watch|watchOS\w*|\w+Watch\w*)\//],
  ['android', /(^|\/)android\/|\.(kt|kts)$/],
  ['windows', /(^|\/)windows\//],
  ['web', /(^|\/)(web|site)\/|\.(tsx|jsx|vue|svelte)$/],
  ['firmware', /(^|\/)firmware\//],
];

const DEP_LINE = /^\s*"(@?[\w./-]+)"\s*:\s*"(\^|~|>=?|<=?|=)?(\d|workspace:|npm:|file:|link:|github:|git\+|https?:)/;

/**
 * Parses a unified diff (git or gh pr diff) into files:
 * { path, status: 'A'|'D'|'M'|'R', added, removed, lines: [the changed lines] }.
 */
export function parseDiff(text) {
  const files = [];
  let f = null;
  for (const line of text.split('\n')) {
    const head = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (head) {
      f = { path: head[2], from: head[1], status: head[1] === head[2] ? 'M' : 'R', added: 0, removed: 0, lines: [] };
      files.push(f);
      continue;
    }
    if (!f) continue;
    if (line.startsWith('new file mode')) f.status = 'A';
    else if (line.startsWith('deleted file mode')) f.status = 'D';
    else if (line.startsWith('+++ ') || line.startsWith('--- ')) continue;
    else if (line.startsWith('+')) { f.added += 1; f.lines.push(line.slice(1)); }
    else if (line.startsWith('-')) { f.removed += 1; f.lines.push(line.slice(1)); }
  }
  return files;
}

/** The kind of a file: changelog, test, docs, copy or code. */
export function kind(path) {
  for (const [k, re] of KINDS) if (re.test(path)) return k;
  return 'code';
}

/** Compiles a target's riskPaths ({ match, why, repo?, level? }) for one repo. Matching ignores case. `level` is `high` (default) or `medium`. */
export function targetRules(riskPaths = [], repo) {
  return riskPaths
    .filter((r) => !r.repo || !repo || r.repo === repo)
    .map((r) => ({ match: new RegExp(r.match, 'i'), why: `target risk path: ${r.why}`, level: r.level === 'medium' ? 'medium' : 'high' }));
}

const uniq = (xs) => [...new Set(xs)];

/**
 * Scores parsed files. Returns { level, reasons: [{ level, why, files }], stats }.
 * Pure: the caller reads the diff and the playbook.
 */
export function score(files, { riskPaths = [], repo } = {}) {
  const reasons = [];
  const add = (level, why, paths) => {
    const r = reasons.find((x) => x.level === level && x.why === why);
    if (r) r.files = uniq([...r.files, ...paths]);
    else reasons.push({ level, why, files: uniq(paths) });
  };
  const paths = (f) => uniq([f.path, f.from].filter(Boolean));

  for (const f of files) {
    for (const rule of HIGH) {
      if (rule.when && rule.when !== f.status) continue;
      if (rule.code && kind(f.path) !== 'code') continue;
      const re = new RegExp(rule.match.source, 'i');
      if (paths(f).some((p) => re.test(p))) add('high', rule.why, [f.path]);
    }
    for (const rule of targetRules(riskPaths, repo)) if (paths(f).some((p) => rule.match.test(p))) add(rule.level, rule.why, [f.path]);
    if (/(^|\/)package\.json$/.test(f.path) && f.lines.some((l) => DEP_LINE.test(l) && !/^\s*"(version|name)"/.test(l))) add('high', 'changes a dependency in package.json', [f.path]);
    if (/(^|\/)(Package\.swift|Cargo\.toml|build\.gradle(\.kts)?|requirements[\w.-]*\.txt|pyproject\.toml|go\.mod|Podfile|Gemfile)$/.test(f.path)) add('high', 'changes a dependency manifest', [f.path]);
  }

  const code = files.filter((f) => kind(f.path) === 'code');
  for (const f of code) {
    if (UI.test(f.path)) add('medium', 'changes user-visible UI', [f.path]);
    else if (API.test(f.path)) add('medium', 'changes API behaviour', [f.path]);
  }
  const lines = files.reduce((n, f) => n + f.added + f.removed, 0);
  if (files.length > LIMITS.files) add('medium', `changes more than ${LIMITS.files} files (${files.length})`, []);
  if (lines > LIMITS.lines) add('medium', `changes more than ${LIMITS.lines} lines (${lines})`, []);
  const platforms = uniq(files.flatMap((f) => PLATFORMS.filter(([, re]) => re.test(f.path)).map(([p]) => p)));
  if (platforms.length > 1) add('medium', `changes more than one platform (${platforms.join(', ')})`, []);

  if (!reasons.length) {
    const kinds = uniq(files.map((f) => kind(f.path)));
    if (!files.length) add('low', 'empty diff', []);
    else if (kinds.includes('code')) add('low', `internal code under the size limit (${code.length} files, ${lines} lines)`, code.map((f) => f.path));
    else add('low', `only ${kinds.join(', ')}`, []);
  }
  const level = LEVELS[Math.max(...reasons.map((r) => LEVELS.indexOf(r.level)))];
  return { level, reasons: reasons.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level)), stats: { files: files.length, lines, platforms } };
}

/** The factory-target blocks of all playbooks, by target name. */
export function loadTargets(dir = join(ROOT, 'targets')) {
  const out = {};
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const m = /```json factory-target\n([\s\S]*?)\n```/.exec(readFileSync(join(dir, f), 'utf8'));
    if (m) out[f.slice(0, -3)] = JSON.parse(m[1]);
  }
  return out;
}

/** The target whose repos include repo. */
export function targetOf(repo, targets) {
  return Object.entries(targets).find(([, t]) => [...(t.issueRepos ?? []), ...(t.codeRepos ?? []), ...Object.keys(t.worktrees ?? {})].includes(repo))?.[0];
}

export function render(result) {
  const out = [result.level];
  for (const r of result.reasons) out.push(`- ${r.level}: ${r.why}${r.files.length ? ` (${r.files.slice(0, 5).join(', ')}${r.files.length > 5 ? `, +${r.files.length - 5}` : ''})` : ''}`);
  return out.join('\n');
}

const gh = (args, input) => execFileSync('gh', args, { encoding: 'utf8', input, maxBuffer: 64 * 1024 * 1024, stdio: [input == null ? 'ignore' : 'pipe', 'pipe', 'pipe'] });

function main(argv) {
  const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
  const [repo, pr] = argv.filter((a, i) => !a.startsWith('--') && !['--diff', '--target'].includes(argv[i - 1]));
  if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo) || (!pr && !flag('--diff'))) {
    console.error('usage: blast-radius.mjs <owner/repo> <pr> [--label] [--json] | <owner/repo> --diff <file|-> [--target <name>] [--json]');
    process.exit(2);
  }
  const targets = loadTargets();
  const name = flag('--target') ?? targetOf(repo, targets);
  const d = flag('--diff');
  const text = d ? readFileSync(d === '-' ? 0 : d, 'utf8') : prDiff(repo, pr);
  const result = { repo, pr: pr ? Number(pr) : null, target: name ?? null, ...score(parseDiff(text), { riskPaths: targets[name]?.riskPaths, repo }) };
  if (argv.includes('--label') && pr) {
    const others = LEVELS.filter((l) => l !== result.level).map((l) => `risk:${l}`).join(',');
    gh(['pr', 'edit', String(pr), '-R', repo, '--add-label', `risk:${result.level}`, '--remove-label', others]);
  }
  console.log(argv.includes('--json') ? JSON.stringify(result, null, 2) : render(result));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
