import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildCommit, checksFor, DEFAULTS, EXIT, judge, preflight, readField, revertPlan, run, runCheck, sameCommit, stampText,
} from '../tools/deploy-check.mjs';
import { loadTargets, targetOf } from '../tools/blast-radius.mjs';
import { lintTarget } from '../tools/targets-lint.mjs';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const CHECK = { repo: 'o/app', url: 'https://app.example/api/health', commit: 'build' };

/** A fetch that answers from a list, one answer per call; the last one repeats. */
function fakeFetch(answers) {
  const calls = [];
  const fn = async (url) => {
    const a = answers[Math.min(calls.length, answers.length - 1)];
    calls.push(url);
    if (a instanceof Error) throw a;
    return { status: a.status ?? 200, text: async () => (typeof a.body === 'string' ? a.body : JSON.stringify(a.body)) };
  };
  fn.calls = calls;
  return fn;
}

const quiet = () => {};

test('sameCommit, readField and judge', () => {
  assert.ok(sameCommit(A, A.slice(0, 7)));
  assert.ok(!sameCommit(A, B));
  assert.ok(!sameCommit('abc', 'abc'), 'shorter than 7 characters is no commit');
  assert.equal(readField({ version: { commit: A } }, 'version.commit'), A);
  assert.equal(readField(null, 'build'), undefined);
  const never = () => false;
  assert.equal(judge({ url: 'u', status: 200, commit: A }, A, never).ok, true);
  assert.match(judge({ url: 'u', status: 503, commit: A }, A, never).why, /answered 503, not 200/);
  assert.match(judge({ url: 'u', error: 'timeout' }, A, never).why, /did not answer \(timeout\)/);
  assert.match(judge({ url: 'u', status: 200, commit: null }, A, never).why, /reports no commit/);
  assert.match(judge({ url: 'u', status: 200, commit: B }, A, never).why, /reports bbbbbbbbbbbb, not aaaaaaaaaaaa/);
  assert.match(judge({ url: 'u', status: 200, commit: B }, A, () => true).why, /newer commit that contains/);
});

test('runCheck: passes on a later try, and sleeps between tries', async () => {
  const fetch = fakeFetch([{ body: { build: B } }, { body: { build: A } }]);
  const sleeps = [];
  const r = await runCheck({ checks: [CHECK], expected: A, tries: 3, delayMs: 15000, io: { fetch, sleep: async (ms) => sleeps.push(ms), log: quiet, newer: () => false } });
  assert.equal(r.ok, true);
  assert.equal(r.tries, 2);
  assert.deepEqual(sleeps, [15000]);
});

test('runCheck: fails after the last try; every URL is asked each try', async () => {
  const fetch = fakeFetch([{ body: { build: B } }]);
  const sleeps = [];
  const checks = [CHECK, { ...CHECK, url: 'https://other.example/health' }];
  const r = await runCheck({ checks, expected: A, tries: 3, delayMs: 10, io: { fetch, sleep: async (ms) => sleeps.push(ms), log: quiet, newer: () => false } });
  assert.equal(r.ok, false);
  assert.equal(fetch.calls.length, 6);
  assert.equal(sleeps.length, 2, 'no sleep after the last try');
  assert.equal(r.results.filter((x) => !x.ok).length, 2);
});

test('runCheck: a non-200 answer, a body that is not JSON, and a network error fail', async () => {
  const io = (answers) => ({ fetch: fakeFetch(answers), sleep: async () => {}, log: quiet, newer: () => false });
  assert.equal((await runCheck({ checks: [CHECK], expected: A, tries: 1, delayMs: 0, io: io([{ status: 500, body: { build: A } }]) })).ok, false);
  assert.equal((await runCheck({ checks: [CHECK], expected: A, tries: 1, delayMs: 0, io: io([{ body: '<html>' }]) })).ok, false);
  assert.equal((await runCheck({ checks: [CHECK], expected: A, tries: 1, delayMs: 0, io: io([new Error('ECONNRESET')]) })).ok, false);
});

test('checksFor: null, another repo, and the defaults', () => {
  assert.equal(checksFor({ deployCheck: null }, 'o/app'), null);
  assert.equal(checksFor({ deployCheck: { checks: [CHECK] } }, 'o/other'), null);
  assert.deepEqual(checksFor({ deployCheck: { checks: [CHECK] } }, 'o/app'), { checks: [CHECK], tries: DEFAULTS.tries, delaySeconds: DEFAULTS.delaySeconds });
  assert.equal(checksFor({ deployCheck: { checks: [CHECK], tries: 9 } }, 'o/app').tries, 9);
});

test('revertPlan: a land queue pushes ship/revert-<sha>; a PR target opens a revert PR', () => {
  const lq = revertPlan({ target: { shipPath: 'land-queue', branchPrefix: 'ship/factory-' }, repo: 'o/app', sha: A, subject: 'Add x', reason: 'r' });
  assert.equal(lq.path, 'land-queue');
  assert.equal(lq.branch, `ship/revert-${A.slice(0, 12)}`);
  assert.match(lq.message, /^Revert "Add x"\n\nThis reverts commit a{40}\./);
  const pr = revertPlan({ target: { shipPath: 'pr', branchPrefix: 'factory/' }, repo: 'o/app', sha: A, subject: 'Add x', reason: 'r' });
  assert.equal(pr.branch, `factory/revert-${A.slice(0, 12)}`);
  assert.equal(pr.title, 'Revert "Add x"');
  assert.match(pr.body, /- r/);
});

test('preflight: a wrong origin and a checkout behind origin/main are refused', () => {
  const git = (table) => (args) => {
    const k = args.join(' ');
    if (!(k in table)) throw new Error(`unexpected git ${k}`);
    if (table[k] instanceof Error) throw table[k];
    return table[k];
  };
  const ok = { 'remote get-url origin': 'git@github.com:o/app.git\n', 'merge-base --is-ancestor origin/main HEAD': '' };
  assert.equal(preflight('o/app', git(ok)), null);
  assert.match(preflight('o/app', git({ ...ok, 'remote get-url origin': 'https://github.com/o/other\n' })), /not o\/app/);
  assert.match(preflight('o/app', git({ ...ok, 'merge-base --is-ancestor origin/main HEAD': new Error('1') })), /behind origin\/main/);
});

test('stamp: the commit from CI variables or git, in the file format', () => {
  assert.equal(buildCommit({ GITHUB_SHA: A }, () => B), A);
  assert.equal(buildCommit({}, () => `${B}\n`), B);
  assert.equal(buildCommit({}, () => { throw new Error('no git'); }), 'unknown');
  assert.equal(buildCommit({ WORKERS_CI_COMMIT_SHA: 'not a sha' }, () => B), 'unknown');
  assert.match(stampText('src/build-info.ts', A), /export const BUILD_COMMIT: string = 'a{40}';/);
  assert.deepEqual(JSON.parse(stampText('public/build.json', A)), { commit: A });
  assert.equal(stampText('build.txt', A), null);
});

// ---------- run(), with a real git origin on disk and a fake fetch and gh ----------

const sh = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

/** A bare origin at <tmp>/o/app.git and a clone with two commits on main. */
function repoFixture() {
  const root = mkdtempSync(join(tmpdir(), 'deploy-check-test-'));
  const origin = join(root, 'o', 'app.git');
  mkdirSync(origin, { recursive: true });
  sh(origin, 'init', '-q', '--bare', '-b', 'main');
  const work = join(root, 'work');
  sh(root, 'clone', '-q', origin, work);
  for (const [k, v] of [['user.name', 'test'], ['user.email', 'test@example.com'], ['commit.gpgsign', 'false']]) sh(work, 'config', k, v);
  sh(work, 'checkout', '-q', '-b', 'main');
  writeFileSync(join(work, 'a.txt'), 'one\n');
  sh(work, 'add', 'a.txt');
  sh(work, 'commit', '-q', '-m', 'First');
  writeFileSync(join(work, 'a.txt'), 'two\n');
  sh(work, 'commit', '-q', '-am', 'Change the label');
  sh(work, 'push', '-q', 'origin', 'main');
  sh(work, 'fetch', '-q', 'origin');
  const head = sh(work, 'rev-parse', 'HEAD').trim();
  return { root, origin, work, head };
}

function ioFor(work, { answers, target }) {
  const ghCalls = [];
  const io = {
    git: (args) => execFileSync('git', args, { cwd: work, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }),
    gh: (args) => { ghCalls.push(args); return args[1] === 'create' ? 'https://github.com/o/app/pull/9\n' : ''; },
    fetch: fakeFetch(answers),
    sleep: async () => {},
    log: quiet,
    targets: { app: target },
    targetOf,
  };
  return { io, ghCalls };
}

const LAND = { shipPath: 'land-queue', branchPrefix: 'ship/factory-', deployCheck: { checks: [CHECK], tries: 2, delaySeconds: 0 } };
const PR = { shipPath: 'pr', branchPrefix: 'factory/', deployCheck: { checks: [CHECK], tries: 2, delaySeconds: 0 } };
const withRepos = (t) => ({ issueRepos: ['o/app'], codeRepos: [], worktrees: {}, ...t });

test('run: no deploy check for the repo exits 3', async () => {
  const { io } = ioFor('/', { answers: [{}], target: withRepos({ ...PR, deployCheck: null }) });
  const r = await run(['o/app'], io);
  assert.equal(r.code, EXIT.none);
  assert.match(r.result.message, /no deploy check for o\/app/);
});

test('run: the live commit is the expected one, so it passes', async () => {
  const f = repoFixture();
  try {
    const { io } = ioFor(f.work, { answers: [{ body: { build: f.head } }], target: withRepos(LAND) });
    const r = await run(['o/app', '--revert'], io);
    assert.equal(r.code, EXIT.pass, JSON.stringify(r.result));
    assert.equal(r.result.expected, f.head);
    assert.equal(r.result.revert, undefined);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('run: a checkout behind origin/main is refused', async () => {
  const f = repoFixture();
  try {
    sh(f.work, 'checkout', '-q', '--detach', 'HEAD~1');
    const { io } = ioFor(f.work, { answers: [{ body: { build: f.head } }], target: withRepos(LAND) });
    const r = await run(['o/app'], io);
    assert.equal(r.code, EXIT.input);
    assert.match(r.result.error, /behind origin\/main/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('run --revert on a land queue: a revert commit on ship/revert-<sha>, main untouched, issue labelled', async () => {
  const f = repoFixture();
  try {
    const { io, ghCalls } = ioFor(f.work, { answers: [{ body: { build: 'c'.repeat(40) } }], target: withRepos(LAND) });
    const r = await run(['o/app', '--revert', '--issue', 'o/app#7'], io);
    assert.equal(r.code, EXIT.fail);
    const branch = `ship/revert-${f.head.slice(0, 12)}`;
    assert.equal(r.result.revert.ok, true, r.result.revert.error);
    assert.equal(r.result.revert.ref, branch);
    assert.equal(sh(f.origin, 'rev-parse', 'main').trim(), f.head, 'main is not pushed');
    assert.equal(sh(f.origin, 'show', `${branch}:a.txt`), 'one\n', 'the revert undoes the change');
    assert.match(sh(f.origin, 'log', '-1', '--format=%B', branch), /^Revert "Change the label"[\s\S]*post-deploy check failed/);
    assert.deepEqual(ghCalls.map((c) => c.slice(0, 2).join(' ')), ['issue reopen', 'issue edit', 'issue comment']);
    assert.ok(ghCalls[1].includes('agent:failed'));
    assert.equal(sh(f.work, 'worktree', 'list').trim().split('\n').length, 1, 'the temporary worktree is gone');
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('run --revert on a PR target: a revert branch and a revert PR', async () => {
  const f = repoFixture();
  try {
    const { io, ghCalls } = ioFor(f.work, { answers: [{ status: 502, body: 'bad gateway' }], target: withRepos(PR) });
    const r = await run(['o/app', '--revert'], io);
    assert.equal(r.code, EXIT.fail);
    assert.equal(r.result.revert.ref, 'https://github.com/o/app/pull/9');
    assert.equal(sh(f.origin, 'show', `factory/revert-${f.head.slice(0, 12)}:a.txt`), 'one\n');
    assert.deepEqual(ghCalls[0].slice(0, 6), ['pr', 'create', '-R', 'o/app', '--head', `factory/revert-${f.head.slice(0, 12)}`]);
    assert.equal(ghCalls.length, 1, 'no --issue, no issue steps');
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('run --revert --dry-run changes nothing', async () => {
  const f = repoFixture();
  try {
    const { io, ghCalls } = ioFor(f.work, { answers: [{ body: { build: 'c'.repeat(40) } }], target: withRepos(PR) });
    const r = await run(['o/app', '--revert', '--issue', 'o/app#7', '--dry-run'], io);
    assert.equal(r.code, EXIT.fail);
    assert.equal(r.result.revert.dryRun, true);
    assert.ok(r.result.revert.steps.some((s) => s.startsWith('gh pr create')));
    assert.deepEqual(ghCalls, []);
    assert.equal(sh(f.origin, 'branch', '--list').trim(), '* main');
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

test('run: a newer commit on main that contains the expected one passes', async () => {
  const f = repoFixture();
  try {
    writeFileSync(join(f.work, 'b.txt'), 'later\n');
    sh(f.work, 'add', 'b.txt');
    sh(f.work, 'commit', '-q', '-m', 'Later');
    sh(f.work, 'push', '-q', 'origin', 'main');
    const later = sh(f.work, 'rev-parse', 'HEAD').trim();
    const { io } = ioFor(f.work, { answers: [{ body: { build: later } }], target: withRepos(LAND) });
    const r = await run(['o/app', '--expect', f.head], io);
    assert.equal(r.code, EXIT.pass, JSON.stringify(r.result));
    assert.match(r.result.results[0].why, /newer commit/);
  } finally { rmSync(f.root, { recursive: true, force: true }); }
});

// ---------- the playbooks ----------

test('the playbooks: Starlings declares its health URLs; the field is linted', () => {
  const targets = loadTargets();
  for (const [n, t] of Object.entries(targets)) assert.ok('deployCheck' in t, n);
  const st = checksFor(targets.starlings, 'envisioning/starlings');
  assert.ok(st.checks.some((c) => c.url === 'https://hq.starlings.work/api/health' && c.commit === 'build'));
  assert.equal(targetOf('envisioning/starlings', targets), 'starlings');
  const md = readFileSync(new URL('../targets/headroom.md', import.meta.url), 'utf8');
  const lint = (v) => lintTarget('headroom', md.replace('"deployCheck": null', `"deployCheck": ${JSON.stringify(v)}`)).join('\n');
  assert.equal(lint({ checks: [{ repo: 'michellzappa/headroom', url: 'https://x.example/health', commit: 'build' }] }), '');
  assert.match(lint({ checks: [] }), /deployCheck: must be null/);
  assert.match(lint({ checks: [{ repo: 'a/b', url: 'https://x.example/', commit: 'build' }] }), /repo a\/b is not a repo/);
  assert.match(lint({ checks: [{ repo: 'michellzappa/headroom', url: 'http://x.example/', commit: 'build' }] }), /https URL/);
  assert.match(lint({ checks: [{ repo: 'michellzappa/headroom', url: 'https://x.example/', commit: '' }] }), /dot path/);
  assert.match(lint({ checks: [{ repo: 'michellzappa/headroom', url: 'https://x.example/', commit: 'build' }], tries: 0 }), /tries/);
});
