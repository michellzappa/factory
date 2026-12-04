// Factory evals: replay merged issues to test models, tiers and rule changes
// (standards/factory.md §14, issue factory#91).
//
// Usage:
//   node tools/evals.mjs harvest <owner/repo> <issue> [--kind build|triage] [--out <dir>] [--tier <t>]
//       Build a case from a closed issue and its merged PR. A public repo's
//       case goes to evals/cases/<target>/, a private repo's case to
//       ~/.factory/evals/cases/<target>/ (on mz-mini), never into this repo.
//   node tools/evals.mjs run --profile <name> --cases <glob> [--parallel 2] [--dry-run] [--allow-private]
//       For each case: a worktree at the base commit, the §8 build step
//       headless (`claude -p` with the profile's model and env, no push, no
//       merge), then grading. Profiles are in evals/profiles.json (haiku,
//       sonnet, opus, minimax-m4). --model <m> is a raw Anthropic model id.
//       A profile that is not Anthropic refuses a case with public !== true
//       unless --allow-private. Real runs cost money and run on mz-mini
//       only. --dry-run prints the plan.
//   node tools/evals.mjs report [--results <dir>] [--json]
//       Pass rate, tokens and cost per case, by model and tier.
// Node built-ins only.

import { execFileSync, spawn } from 'node:child_process';
import { appendFileSync, existsSync, globSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarget } from './factory-state.mjs';
import { append as ledgerAppend, lineProblems } from './ledger.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const HOME = () => process.env.FACTORY_HOME || join(homedir(), '.factory');
export const MODELS = { haiku: 'small', sonnet: 'standard', opus: 'deep' };

// ---------- targets and gates ----------

/** The targets with their gates, from targets/*.md. */
export function loadTargets(dir = join(ROOT, 'targets')) {
  return readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => readTarget(readFileSync(join(dir, f), 'utf8'), f.slice(0, -3)));
}

export function targetFor(repo, targets = loadTargets()) {
  return targets.find((t) => t.issueRepos.includes(repo) || t.codeRepos.includes(repo)) ?? null;
}

/**
 * The gate and hidden-test commands for a set of changed files: every rule
 * of the target's `gates` whose `match` hits a file, in rule order. A rule
 * with `repo` applies only to that repo. A rule with `gate: null` means CI
 * is the only gate.
 */
export function gatesFor(files, rules = [], repo = null) {
  const hit = rules.filter((r) => (!r.repo || !repo || r.repo === repo) && files.some((f) => new RegExp(r.match).test(f)));
  return {
    gate: hit.map((r) => r.gate).filter(Boolean),
    test: hit.map((r) => r.test).filter(Boolean),
  };
}

// ---------- harvest ----------

const TEST_FILE = /(^|\/)(tests?|__tests__|spec|[A-Za-z]+Tests)\/|\.(test|spec)\.[cm]?[jt]sx?$|Tests?\.(swift|kt)$|(^|\/)test_[^/]+\.py$/;
export const isTestFile = (path) => TEST_FILE.test(path);

/** A first guess of the tier from the files a merged PR changed (§3). */
export function guessTier(files, labels = []) {
  const label = labels.map((l) => /^model:(small|standard|deep)$/.exec(l)?.[1]).find(Boolean);
  if (label) return label;
  if (files.some((f) => /migration|schema|auth|billing|entitlement|security/i.test(f))) return 'deep';
  const tops = new Set(files.map((f) => f.split('/')[0]));
  if (tops.size > 3) return 'deep';
  if (files.every((f) => /\.md$|^docs\//.test(f))) return 'small';
  return 'standard';
}

/** One case from the GraphQL answer about an issue and its PRs. Pure. */
export function buildCase({ repo, issue, diff, kind = 'build', target, tier, isPrivate = true }) {
  const prs = issue.closedByPullRequestsReferences.nodes.filter((p) => p.merged);
  if (!prs.length) throw new Error(`${repo}#${issue.number} has no merged PR`);
  const pr = prs.sort((a, b) => a.mergedAt.localeCompare(b.mergedAt)).at(-1);
  const files = pr.files.nodes.map((f) => f.path);
  const labels = issue.labels.nodes.map((l) => l.name);
  const edits = issue.userContentEdits?.nodes ?? [];
  // userContentEdits come newest first; each `diff` is the full body at that edit.
  const atMerge = edits.find((e) => e.editedAt <= pr.mergedAt && e.diff != null)?.diff ?? issue.body;
  const raw = edits.length ? edits.at(-1).diff ?? issue.body : null;
  const base = pr.mergeCommit.parents.nodes[0]?.oid;
  if (!base) throw new Error(`${repo}#${issue.number}: merge commit has no parent`);
  const gates = gatesFor(files, target?.gates, repo);
  const c = {
    id: `${repo.split('/')[1]}-${issue.number}`,
    kind,
    target: target?.name ?? null,
    repo,
    public: !isPrivate,
    issue: issue.number,
    title: issue.title,
    tier: tier ?? guessTier(files, labels),
    mergedAt: pr.mergedAt,
    pr: pr.number,
    base,
    merge: pr.mergeCommit.oid,
    spec: atMerge,
    specEditedAfterMerge: Boolean(issue.lastEditedAt && issue.lastEditedAt > pr.mergedAt && atMerge === issue.body),
    files,
    hidden: files.filter(isTestFile),
    changelog: files.some((f) => /^changelog\/updates\//.test(f)),
    gate: gates.gate,
    test: gates.test,
    reference: diff,
  };
  if (kind === 'triage') {
    if (!raw || raw === atMerge) throw new Error(`${repo}#${issue.number}: no earlier body to use as the raw issue`);
    c.raw = raw;
  }
  return c;
}

const ISSUE_QUERY = `query($owner: String!, $name: String!, $n: Int!) {
  repository(owner: $owner, name: $name) {
    isPrivate
    issue(number: $n) {
      number title body lastEditedAt
      labels(first: 30) { nodes { name } }
      userContentEdits(first: 50) { nodes { editedAt diff } }
      closedByPullRequestsReferences(first: 10, includeClosedPrs: true) {
        nodes { number merged mergedAt mergeCommit { oid parents(first: 1) { nodes { oid } } } files(first: 100) { nodes { path } } }
      }
    }
  }
}`;

function harvest(repo, n, opts) {
  const [owner, name] = repo.split('/');
  const res = JSON.parse(execFileSync('gh', ['api', 'graphql', '-f', `query=${ISSUE_QUERY}`, '-f', `owner=${owner}`, '-f', `name=${name}`, '-F', `n=${n}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  const r = res.data.repository;
  const merged = r.issue.closedByPullRequestsReferences.nodes.filter((p) => p.merged).sort((a, b) => a.mergedAt.localeCompare(b.mergedAt)).at(-1);
  if (!merged) throw new Error(`${repo}#${n} has no merged PR`);
  const diff = execFileSync('gh', ['pr', 'diff', String(merged.number), '-R', repo], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const target = targetFor(repo);
  const c = buildCase({ repo, issue: r.issue, diff, kind: opts.kind, target, tier: opts.tier, isPrivate: r.isPrivate });
  const out = opts.out ?? (r.isPrivate ? join(HOME(), 'evals', 'cases', c.target ?? owner) : join(ROOT, 'evals', 'cases', c.target ?? owner));
  mkdirSync(out, { recursive: true });
  const file = join(out, `${c.id}${c.kind === 'triage' ? '-triage' : ''}.json`);
  writeFileSync(file, `${JSON.stringify(c, null, 2)}\n`);
  return { file, private: r.isPrivate, c };
}

// ---------- the build prompt ----------

/** The prompt for the headless build step. Never contains the reference. */
export function buildPrompt(c) {
  return [
    `You are the build subagent of a factory run (${c.target ?? c.repo}), in an eval.`,
    'Read ~/Dev/factory/standards/factory.md §8 and the target playbook, then build this issue in the current worktree.',
    'Rules for this eval: do not push, do not open a PR, do not merge, do not comment on GitHub, do not change labels.',
    'Make exactly one commit. Run the gate the issue or the playbook names when it runs on this machine.',
    'When you are done, end with one line: DONE or STOPPED: <reason>.',
    '',
    `Issue ${c.repo}#${c.issue}: ${c.title}`,
    '',
    c.spec,
  ].join('\n');
}

/** The prompt for a triage case: turn the raw issue into a spec. */
export function triagePrompt(c) {
  return [
    'You are the triage step of a factory run, in an eval. Read ~/Dev/factory/standards/factory.md §3 and §6.',
    'Rewrite this issue into a buildable spec in the issue shape. Print only the new body. Do not touch GitHub.',
    '',
    `Issue ${c.repo}#${c.issue}: ${c.title}`,
    '',
    c.raw,
  ].join('\n');
}

// ---------- grading ----------

const SECRET = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}\b/,
  /\bxox[abpr]-[A-Za-z0-9-]{10,}\b/,
];

/** Paths the spec names in backticks, from `## Where` and `## What to do`. */
export function specPaths(spec) {
  const out = new Set();
  for (const m of (spec ?? '').matchAll(/`([\w.@-]+(?:\/[\w.@*-]+)+\/?)(?::\d+(?:-\d+)?)?`/g)) out.add(m[1]);
  return [...out];
}

/** Changed files and added lines from a unified diff. */
export function parseDiff(diff) {
  const files = [];
  const added = [];
  for (const line of (diff ?? '').split('\n')) {
    const f = /^\+\+\+ b\/(.+)$/.exec(line);
    if (f) files.push(f[1]);
    else if (line.startsWith('+') && !line.startsWith('+++')) added.push(line.slice(1));
  }
  return { files, added };
}

/**
 * The rule checks, by script (§14 grading step 2). Each is true, false, or
 * null when it does not apply.
 */
export function ruleChecks(c, { diff, commits }) {
  const { files, added } = parseDiff(diff);
  const paths = specPaths(c.spec);
  const inSpec = (f) => paths.some((p) => f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`) || (p.includes('*') && new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*')}$`).test(f)));
  const extra = paths.length ? files.filter((f) => !inSpec(f) && !/^changelog\/updates\//.test(f) && !/\.md$/.test(f)) : [];
  const wantsDocs = /\bdocs?\b|README|AGENTS\.md/i.test(/## What to do([\s\S]*?)(\n## |$)/.exec(c.spec ?? '')?.[1] ?? '');
  return {
    changelog: c.changelog ? files.some((f) => /^changelog\/updates\//.test(f)) : null,
    oneCommit: commits === 1,
    inSpec: paths.length ? extra.length === 0 : null,
    extraFiles: extra,
    noSecrets: !added.some((l) => SECRET.some((re) => re.test(l))),
    docs: wantsDocs ? files.some((f) => /\.md$|^docs\//.test(f)) : null,
  };
}

/** Parses the judge's answer: first line PASS or FAIL, then one line. */
export function parseJudge(text) {
  const m = /\b(PASS|FAIL)\b[:\s-]*(.*)/.exec(text ?? '');
  return m ? { pass: m[1] === 'PASS', line: m[2].trim().split('\n')[0] } : { pass: null, line: 'judge gave no PASS or FAIL' };
}

export function judgePrompt(c, diff) {
  const rubric = readFileSync(join(ROOT, 'evals', 'rubric.md'), 'utf8');
  return [rubric, '', '## Spec', '', c.spec, '', '## Reference diff (the merged PR)', '', '```diff', c.reference, '```', '', '## Candidate diff', '', '```diff', diff, '```'].join('\n');
}

/** The case result from its parts. `core` is the score that counts first. */
export function score({ gate, hidden, rules, judge }) {
  const core = gate !== false && hidden !== false;
  const rulesOk = Object.entries(rules).every(([k, v]) => k === 'extraFiles' || v !== false);
  return { core, rules: rulesOk, judge: judge?.pass ?? null, pass: core && rulesOk && judge?.pass !== false };
}

// ---------- profiles ----------

/** The profiles in evals/profiles.json, without the `_note` key. */
export function loadProfiles(file = join(ROOT, 'evals', 'profiles.json')) {
  const all = JSON.parse(readFileSync(file, 'utf8'));
  return Object.fromEntries(Object.entries(all).filter(([k]) => !k.startsWith('_')).map(([name, p]) => [name, { name, env: {}, ...p }]));
}

/** The problems of one profile; [] when it is valid. A profile never holds a key. */
export function profileProblems(p) {
  const out = [];
  if (!p.provider || !p.model) out.push(`${p.name}: needs provider and model`);
  if (p.provider !== 'anthropic' && (!p.keyFrom || !p.keyEnv)) out.push(`${p.name}: a non-Anthropic profile needs keyFrom and keyEnv`);
  for (const [k, v] of Object.entries(p.env ?? {})) {
    if (/key|token|secret/i.test(k)) out.push(`${p.name}: env ${k} looks like a key; name it in keyFrom instead`);
    if (typeof v !== 'string') out.push(`${p.name}: env ${k} must be a string`);
  }
  return out;
}

/** --profile <name>, or --model <id> as a raw Anthropic profile. */
export function resolveProfile({ profile, model }, profiles = loadProfiles()) {
  if (profile) {
    const p = profiles[profile];
    if (!p) throw new Error(`evals: no profile ${profile} in evals/profiles.json (${Object.keys(profiles).join(', ')})`);
    const problems = profileProblems(p);
    if (problems.length) throw new Error(`evals: ${problems.join('; ')}`);
    return p;
  }
  if (model) return profiles[model] ?? { name: model, provider: 'anthropic', model, env: {} };
  throw new Error('evals: give --profile <name> (or --model <id>)');
}

/**
 * The cases a profile may run. A profile that is not Anthropic sends the
 * spec and the code to another provider, so it runs only on cases with
 * `public: true`, unless allowPrivate.
 */
export function privacyRefusals(cases, profile, allowPrivate = false) {
  if (profile.provider === 'anthropic' || allowPrivate) return [];
  return cases.filter((c) => c.public !== true).map((c) => c.id);
}

/** The env for claude: the profile's overrides and its key, read at run time. Never logged. */
export function profileEnv(p, env = process.env, keychain = readKeychain) {
  const out = { ...env, ...p.env };
  if (p.keyFrom) {
    const key = (p.keyFrom.env && env[p.keyFrom.env]) || (p.keyFrom.keychain && keychain(p.keyFrom.keychain));
    if (!key) throw new Error(`evals: profile ${p.name} has no key: set ${p.keyFrom.env ?? '(no env)'} or the Keychain item ${p.keyFrom.keychain ?? '(none)'}`);
    out[p.keyEnv] = key;
  }
  return out;
}

function readKeychain(service) {
  try {
    return execFileSync('security', ['find-generic-password', '-s', service, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

const JUDGE = { name: 'opus', provider: 'anthropic', model: 'opus', env: {} };
const TRIAGE_BUILDER = { name: 'haiku', provider: 'anthropic', model: 'haiku', env: {} };

// ---------- run ----------

const cli = (model) => ['-p', '--model', model, '--output-format', 'json', '--permission-mode', 'acceptEdits', '--allowedTools', 'Bash,Read,Edit,Write,Glob,Grep'];

/** The steps one case takes, as data: --dry-run prints them, run executes them. */
export function planCase(c, { profile, work, repos }) {
  const model = profile.model;
  const keyFrom = profile.keyFrom ? [profile.keyFrom.env, profile.keyFrom.keychain && `Keychain ${profile.keyFrom.keychain}`].filter(Boolean).join(' or ') : '';
  const envParts = [...Object.entries(profile.env ?? {}).map(([k, v]) => `${k}=${v}`), ...(profile.keyEnv ? [`${profile.keyEnv}=<${keyFrom}>`] : [])];
  const envText = envParts.length ? `${envParts.join(' ')} ` : '';
  const wt = join(work, `${c.id}-${profile.name}`);
  const mirror = join(repos, c.repo);
  const steps = [];
  steps.push({ step: 'mirror', cmd: `[ -d ${mirror} ] || gh repo clone ${c.repo} ${mirror} -- --filter=blob:none; git -C ${mirror} fetch -q origin ${c.base} ${c.merge}` });
  steps.push({ step: 'worktree', cmd: `git -C ${mirror} worktree add --detach ${wt} ${c.base}` });
  if (c.kind === 'triage') {
    steps.push({ step: 'triage', cmd: `${envText}claude ${cli(model).join(' ')} <triage prompt: raw issue ${c.repo}#${c.issue}>` });
    steps.push({ step: 'build', cmd: `claude ${cli('haiku').join(' ')} <build prompt: the new spec>`, note: 'spec quality: a Haiku build of the new spec' });
  } else {
    steps.push({ step: 'build', cmd: `${envText}claude ${cli(model).join(' ')} <build prompt: ${c.repo}#${c.issue}, ${c.spec.length} chars, no reference>` });
  }
  for (const g of c.gate) steps.push({ step: 'gate', cmd: g });
  if (c.hidden.length) steps.push({ step: 'hidden', cmd: `git checkout ${c.merge} -- ${c.hidden.join(' ')} && ${c.test.join(' && ') || '(no test command for these paths)'}` });
  steps.push({ step: 'rules', cmd: 'changelog, one commit, files in the spec, no secrets, docs' });
  steps.push({ step: 'judge', cmd: `claude -p --model opus <evals/rubric.md + spec + reference + candidate diff>` });
  steps.push({ step: 'record', cmd: `${join(HOME(), 'evals', 'results')}/<run>.jsonl and ledger.mjs (source eval)` });
  steps.push({ step: 'clean', cmd: `git -C ${mirror} worktree remove --force ${wt}` });
  return { case: c.id, tier: c.tier, mergedAt: c.mergedAt, public: c.public === true, worktree: wt, steps };
}

const sh = (cmd, cwd) => new Promise((done) => {
  const p = spawn('/bin/zsh', ['-lc', cmd], { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => done({ code, out }));
});

const claude = (profile, prompt, cwd) => new Promise((done) => {
  const p = spawn('claude', cli(profile.model), { cwd, env: profileEnv(profile), stdio: ['pipe', 'pipe', 'pipe'] });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', () => {});
  p.on('close', () => {
    try { done(JSON.parse(out)); } catch { done({ result: out, is_error: true }); }
  });
  p.stdin.end(prompt);
});

const usage = (r) => ({
  tokensIn: (r?.usage?.input_tokens ?? 0) + (r?.usage?.cache_read_input_tokens ?? 0) + (r?.usage?.cache_creation_input_tokens ?? 0),
  tokensOut: r?.usage?.output_tokens ?? 0,
  turns: r?.num_turns ?? 0,
  costUsd: r?.total_cost_usd ?? 0,
});

async function runCase(c, { profile, work, repos, runId }) {
  const model = profile.name;
  const plan = planCase(c, { profile, work, repos });
  const started = Date.now();
  const at = (name) => plan.steps.find((s) => s.step === name);
  const mirror = join(repos, c.repo);
  for (const s of ['mirror', 'worktree']) {
    const r = await sh(at(s).cmd, ROOT);
    if (r.code !== 0) return { case: c.id, model, tier: c.tier, error: `${s}: ${r.out.slice(-500)}` };
  }
  const wt = plan.worktree;
  let build;
  const spent = { tokensIn: 0, tokensOut: 0, turns: 0, costUsd: 0 };
  const add = (u) => { for (const k of Object.keys(spent)) spent[k] += u[k]; };
  if (c.kind === 'triage') {
    const t = await claude(profile, triagePrompt(c), wt);
    add(usage(t));
    build = await claude(TRIAGE_BUILDER, buildPrompt({ ...c, spec: t.result ?? '' }), wt);
  } else {
    build = await claude(profile, buildPrompt(c), wt);
  }
  add(usage(build));
  const commits = Number((await sh(`git rev-list --count ${c.base}..HEAD`, wt)).out.trim()) || 0;
  const diff = (await sh(`git diff ${c.base}..HEAD`, wt)).out;
  let gate = null;
  for (const g of c.gate) { const r = await sh(g, wt); gate = r.code === 0; if (!gate) break; }
  let hidden = null;
  if (c.hidden.length && c.test.length) hidden = (await sh(at('hidden').cmd, wt)).code === 0;
  const rules = ruleChecks(c, { diff, commits });
  const j = await claude(JUDGE, judgePrompt(c, diff), wt);
  const judge = parseJudge(j.result);
  const judgeCost = usage(j).costUsd;
  await sh(`git -C ${mirror} worktree remove --force ${wt}`, ROOT);
  const s = score({ gate, hidden, rules, judge });
  return { run: runId, case: c.id, kind: c.kind, target: c.target, repo: c.repo, issue: c.issue, model, tier: c.tier, mergedAt: c.mergedAt, gate, hidden, rules, judge, ...s, ...spent, judgeCostUsd: judgeCost, wallSeconds: Math.round((Date.now() - started) / 1000) };
}

export function ledgerLine(r, date) {
  const line = { date, source: 'eval', target: r.target ?? 'unknown', repo: r.repo, issue: r.issue, tier: r.tier, model: r.model, outcome: r.pass ? 'pass' : 'fail', case: r.case, tokensIn: r.tokensIn, tokensOut: r.tokensOut, turns: r.turns, wallSeconds: r.wallSeconds };
  if (lineProblems(line).length) throw new Error(lineProblems(line).join('; '));
  return line;
}

async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

export function readCases(pattern) {
  return globSync(pattern, { cwd: ROOT }).sort().map((f) => JSON.parse(readFileSync(resolve(ROOT, f), 'utf8')));
}

// ---------- report ----------

export function summarizeResults(results) {
  const groups = new Map();
  for (const r of results) {
    const k = `${r.model}\t${r.tier}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.entries()].map(([k, rs]) => {
    const [model, tier] = k.split('\t');
    const sum = (f) => rs.reduce((a, r) => a + (r[f] ?? 0), 0);
    return {
      model, tier, cases: rs.length,
      pass: rs.filter((r) => r.pass).length / rs.length,
      core: rs.filter((r) => r.core).length / rs.length,
      tokensPerCase: Math.round((sum('tokensIn') + sum('tokensOut')) / rs.length),
      costPerCase: Math.round(((sum('costUsd') + sum('judgeCostUsd')) / rs.length) * 100) / 100,
      turnsPerCase: Math.round(sum('turns') / rs.length),
    };
  }).sort((a, b) => a.model.localeCompare(b.model) || a.tier.localeCompare(b.tier));
}

export function renderSummary(rows) {
  const pct = (x) => `${Math.round(x * 100)}%`;
  return [
    '| Model | Tier | Cases | Pass | Core (gate + hidden) | Tokens per case | Cost per case (USD) | Turns per case |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.model} | ${r.tier} | ${r.cases} | ${pct(r.pass)} | ${pct(r.core)} | ${r.tokensPerCase.toLocaleString('en-US')} | ${r.costPerCase} | ${r.turnsPerCase} |`),
  ].join('\n');
}

// ---------- main ----------

async function main(argv) {
  const [cmd, ...rest] = argv;
  const opt = (flag, d) => (rest.includes(flag) ? rest[rest.indexOf(flag) + 1] : d);
  if (cmd === 'harvest') {
    const [repo, n] = rest;
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || !/^\d+$/.test(n ?? '')) throw new Error('usage: evals.mjs harvest <owner/repo> <issue>');
    const { file, private: priv, c } = harvest(repo, Number(n), { kind: opt('--kind', 'build'), out: opt('--out'), tier: opt('--tier') });
    console.log(`evals: ${c.id} (${c.kind}, ${c.tier}, ${c.files.length} files, ${c.hidden.length} hidden tests) -> ${file}${priv ? ' (private repo: kept out of the factory repo)' : ''}`);
    return;
  }
  if (cmd === 'run') {
    const pattern = opt('--cases');
    if (!pattern) throw new Error('usage: evals.mjs run --profile <name> --cases <glob> [--parallel n] [--dry-run] [--allow-private]');
    const profile = resolveProfile({ profile: opt('--profile'), model: opt('--model') });
    const model = profile.name;
    const cases = readCases(pattern);
    if (!cases.length) throw new Error(`evals: no case matches ${pattern}`);
    const refused = privacyRefusals(cases, profile, rest.includes('--allow-private'));
    if (refused.length) throw new Error(`evals: profile ${profile.name} (${profile.provider}) would send private or unmarked cases to another provider: ${refused.join(', ')}. Pass --allow-private only with mz's yes.`);
    const work = opt('--work', join(HOME(), 'evals', 'work'));
    const repos = opt('--repos', join(HOME(), 'evals', 'repos'));
    const parallel = Number(opt('--parallel', '2'));
    if (rest.includes('--dry-run')) {
      console.log(`evals: dry run, profile ${profile.name} (${profile.provider} ${profile.model}), ${cases.length} cases, ${parallel} in parallel. Nothing runs.`);
      if (profile.note) console.log(`note: ${profile.note}`);
      for (const c of cases) {
        const p = planCase(c, { profile, work, repos });
        console.log(`\n${p.case} (${c.kind}, tier ${p.tier}, ${p.public ? 'public' : 'private'}, merged ${p.mergedAt.slice(0, 10)})`);
        for (const s of p.steps) console.log(`  ${s.step.padEnd(9)} ${s.cmd}${s.note ? `  (${s.note})` : ''}`);
      }
      return;
    }
    if (!/^mini/i.test(hostname()) && !rest.includes('--anywhere')) throw new Error('evals: real runs run on mz-mini (global rule). Use --dry-run here.');
    const runId = `${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}-${model}`;
    const resultsDir = join(HOME(), 'evals', 'results');
    mkdirSync(resultsDir, { recursive: true });
    mkdirSync(work, { recursive: true });
    const results = await pool(cases, parallel, async (c) => {
      const r = await runCase(c, { profile, work, repos, runId });
      appendFileSync(join(resultsDir, `${runId}.jsonl`), `${JSON.stringify(r)}\n`);
      if (!r.error) ledgerAppend(ledgerLine(r, new Date().toISOString().slice(0, 10)));
      console.log(`${r.case}: ${r.error ? `error ${r.error}` : `${r.pass ? 'pass' : 'fail'} (core ${r.core}, rules ${r.rules}, judge ${r.judge})`}`);
      return r;
    });
    console.log(`\n${renderSummary(summarizeResults(results.filter((r) => !r.error)))}`);
    return;
  }
  if (cmd === 'report') {
    const dir = opt('--results', join(HOME(), 'evals', 'results'));
    const rows = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => readFileSync(join(dir, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))).filter((r) => !r.error) : [];
    const s = summarizeResults(rows);
    console.log(rest.includes('--json') ? JSON.stringify(s, null, 2) : rows.length ? renderSummary(s) : `evals: no results in ${dir}`);
    return;
  }
  throw new Error('usage: evals.mjs harvest | run | report (see the header of tools/evals.mjs)');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => { console.error(err.message); process.exit(1); });
}

