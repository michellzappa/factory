// Checks every factory repo against the floor (standards/floor.md): the things
// that repeat from app to app, each with one rule and one shared copy. It reads
// each repo's default branch on GitHub, so it needs no checkout.
//
// The repos come from targets/*.md and ops/light.json. ops/floor.json holds
// only what differs: repos the floor skips, and exceptions with their reason.
//
// Usage: node tools/floor.mjs [--target <name>] [--repo <owner/name>] [--json] [--strict]
// --strict exits 1 when a check fails. Needs `gh` signed in with read access.
// Node built-ins only.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarget } from './factory-state.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Android app modules: a manifest under src/main, outside vendored code. */
const ANDROID = /(^|\/)src\/main\/AndroidManifest\.xml$/;
const IOS = /(^|\/)project\.yml$/;
const VENDOR = /^vendor\/factory\/([\w.-]+\.mjs)$/i;
const STUDIO = { repo: 'michellzappa/blog', path: 'lib/apps.ts' };
const PLAY_WORKFLOW = 'michellzappa/factory/.github/workflows/play-release.yml@';

const has = (ctx, re) => ctx.paths.some((p) => re.test(p));
const vendored = (ctx, name) => has(ctx, new RegExp(`^vendor/factory/${name.replace('.', '\\.')}$`, 'i'));
const workflows = (ctx) => ctx.paths.filter((p) => /^\.github\/workflows\/.+\.ya?ml$/.test(p));

/**
 * lib/apps.ts names a repo: as "owner/name" (activity, docs, a Source link),
 * or as repo("name"), release("name") for a michellzappa repo.
 */
export function inRegistry(registry, repo) {
  const [owner, name] = repo.split('/');
  const quoted = (s) => new RegExp(`["/]${s.replace(/[.]/g, '\\.')}"`).test(registry);
  return quoted(repo) || (owner === 'michellzappa' && new RegExp(`\\b(repo|release)\\("${name.replace(/[.]/g, '\\.')}"\\)`).test(registry));
}

/** The repo ships an app. A library, a service or a site has no release of its own. */
const hasApp = (ctx) => has(ctx, ANDROID) || has(ctx, IOS);

/**
 * One floor item. standard: the light standard it belongs to (ops/light.json),
 * null when light repos do not have it, or 'any' when every light repo has it. applies(ctx): the repo has the thing.
 * problem(ctx): null when the repo meets it, else one sentence.
 */
export const ITEMS = [
  {
    id: 'agents',
    standard: 'agents',
    applies: () => true,
    problem: (ctx) => {
      if (!ctx.paths.includes('AGENTS.md')) return 'no AGENTS.md';
      if (!ctx.paths.includes('CLAUDE.md')) return 'no CLAUDE.md';
      return ctx.read('CLAUDE.md').includes('@AGENTS.md') ? null : 'CLAUDE.md does not import @AGENTS.md';
    },
  },
  {
    id: 'gate',
    standard: 'gates',
    applies: () => true,
    problem: (ctx) => {
      // A light repo needs CI on pull requests, not a verify script (gates §8, factory §15).
      if (ctx.light) return workflows(ctx).some((p) => ctx.read(p).includes('pull_request')) ? null : 'no CI workflow on pull requests';
      if (has(ctx, /^scripts\/verify(\.sh|\.mjs)?$/)) return null;
      const pkg = ctx.paths.includes('package.json') ? JSON.parse(ctx.read('package.json')) : null;
      return pkg?.scripts?.verify ? null : 'no verify command (scripts/verify or a package.json "verify" script)';
    },
  },
  {
    id: 'changelog',
    standard: 'changelog',
    applies: (ctx) => ctx.light || hasApp(ctx),
    problem: (ctx) => {
      if (!vendored(ctx, 'changelog.mjs')) return 'no vendor/factory/changelog.mjs';
      return ctx.paths.includes('changelog/config.json') ? null : 'no changelog/config.json';
    },
  },
  {
    id: 'versioning',
    standard: 'versioning',
    applies: (ctx) => ctx.light || hasApp(ctx),
    problem: (ctx) => {
      if (!ctx.paths.includes('VERSION')) return 'no VERSION file';
      return vendored(ctx, 'version.mjs') ? null : 'no vendor/factory/version.mjs';
    },
  },
  {
    id: 'release-cut',
    standard: null,
    applies: hasApp,
    problem: (ctx) => (ctx.paths.includes('scripts/cut-release.sh') ? null : 'no scripts/cut-release.sh'),
  },
  {
    id: 'security-file',
    standard: null,
    applies: () => true,
    problem: (ctx) => (has(ctx, /^(\.github\/|docs\/)?SECURITY\.md$/) ? null : 'no SECURITY.md'),
  },
  {
    id: 'feature-map',
    standard: null,
    applies: hasApp,
    problem: (ctx) => {
      if (!ctx.paths.includes('features.json')) return 'no features.json';
      return vendored(ctx, 'features.mjs') ? null : 'no vendor/factory/features.mjs';
    },
  },
  {
    id: 'haptics',
    standard: null,
    applies: (ctx) => has(ctx, ANDROID),
    problem: (ctx) => (vendored(ctx, 'haptics.mjs') ? null : 'no vendor/factory/haptics.mjs'),
  },
  {
    id: 'shared-tools',
    standard: null,
    applies: (ctx) => has(ctx, VENDOR),
    problem: (ctx) => {
      const old = ctx.paths
        .filter((p) => VENDOR.test(p))
        .filter((p) => ctx.tools[VENDOR.exec(p)[1]] !== ctx.sha(p))
        .map((p) => VENDOR.exec(p)[1]);
      return old.length ? `old or edited copy of ${old.join(', ')}` : null;
    },
  },
  {
    id: 'studio-page',
    standard: 'any',
    // Light repos: a library is no app, and an app that is only for mz has no page.
    applies: (ctx) => Boolean(ctx.registry) && ctx.ships !== false && hasApp(ctx),
    problem: (ctx) => (inRegistry(ctx.registry, ctx.repo) ? null : `not in ${STUDIO.path} of ${STUDIO.repo}`),
  },
  {
    id: 'android-release',
    standard: null,
    applies: (ctx) => has(ctx, ANDROID),
    problem: (ctx) =>
      workflows(ctx).some((p) => ctx.read(p).includes(PLAY_WORKFLOW))
        ? null
        : 'does not release to Play through the factory workflow',
  },
];

/** The git blob sha of a file's bytes, as the GitHub tree reports it. */
export const blobSha = (bytes) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');

/** Each repo once, with where it comes from: [{ repo, target, apply }]. */
export function repoList({ targets, light, floor }) {
  const out = new Map();
  for (const t of targets) {
    for (const repo of [t.tracker, ...t.issueRepos, ...t.codeRepos]) {
      if (!out.has(repo)) out.set(repo, { repo, target: t.name, apply: null });
    }
  }
  for (const r of light.repos) out.set(r.repo, { repo: r.repo, target: 'light', apply: r.apply, ships: r.ships });
  return [...out.values()].filter((r) => !floor.skip[r.repo]);
}

/** [{ item, status: 'ok' | 'gap' | 'exception', note }] for one repo. */
export function checkRepo(ctx, { apply = null, exceptions = {} } = {}) {
  const own = { ...ctx, light: Boolean(apply) };
  return ITEMS.filter((i) => (apply ? i.standard === 'any' || apply.includes(i.standard) : true) && i.applies(own)).map((i) => {
    if (exceptions[i.id]) return { item: i.id, status: 'exception', note: exceptions[i.id] };
    const note = i.problem(own);
    return { item: i.id, status: note ? 'gap' : 'ok', note };
  });
}

const gh = (path) => JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64e6 }));

/** The context of a repo's default branch, from the GitHub API. */
function remoteContext(repo, tools) {
  const tree = gh(`repos/${repo}/git/trees/HEAD?recursive=1`);
  if (tree.truncated) throw new Error(`${repo}: the file tree is truncated`);
  const shas = new Map(tree.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
  const cache = new Map();
  return {
    paths: [...shas.keys()],
    tools,
    sha: (p) => shas.get(p),
    read: (p) => {
      if (!cache.has(p)) cache.set(p, Buffer.from(gh(`repos/${repo}/git/blobs/${shas.get(p)}`).content, 'base64').toString('utf8'));
      return cache.get(p);
    },
  };
}

function main(args) {
  const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const read = (p) => readFileSync(join(ROOT, p), 'utf8');
  const targets = readdirSync(join(ROOT, 'targets'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => readTarget(read(`targets/${f}`), f.slice(0, -3)));
  const floor = JSON.parse(read('ops/floor.json'));
  const tools = Object.fromEntries(
    readdirSync(join(ROOT, 'tools')).map((f) => [f, blobSha(readFileSync(join(ROOT, 'tools', f)))]),
  );
  const repos = repoList({ targets, light: JSON.parse(read('ops/light.json')), floor }).filter(
    (r) => (!flag('--target') || r.target === flag('--target')) && (!flag('--repo') || r.repo === flag('--repo')),
  );
  if (!repos.length) throw new Error('no repo matches');
  const registry = Buffer.from(gh(`repos/${STUDIO.repo}/contents/${STUDIO.path}`).content, 'base64').toString('utf8');
  const report = repos.map((r) => ({
    ...r,
    results: checkRepo({ ...remoteContext(r.repo, tools), repo: r.repo, ships: r.ships, registry }, { apply: r.apply, exceptions: floor.exceptions[r.repo] }),
  }));
  if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const r of report) {
      const gaps = r.results.filter((x) => x.status === 'gap');
      console.log(`${r.repo} (${r.target}): ${gaps.length ? `${gaps.length} gap(s)` : 'meets the floor'}`);
      for (const g of gaps) console.log(`  ${g.item}: ${g.note}`);
    }
  }
  if (args.includes('--strict') && report.some((r) => r.results.some((x) => x.status === 'gap'))) process.exit(1);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
