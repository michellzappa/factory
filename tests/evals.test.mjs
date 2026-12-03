import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  buildCase, buildPrompt, gatesFor, guessTier, isTestFile, judgePrompt, ledgerLine, parseDiff, parseJudge,
  planCase, readCases, renderSummary, ruleChecks, score, specPaths, summarizeResults, targetFor, loadTargets,
  loadProfiles, privacyRefusals, profileEnv, profileProblems, resolveProfile,
} from '../tools/evals.mjs';

const SPEC = 'Repeat stops.\n\n## Where\n\n`backend/src/tasks.ts:120` and `backend/test/`.\n\n## What to do\n\n1. Fix the spawn in `backend/src/tasks.ts`.\n2. Update docs/BACKEND.md.\n\n## Done when\n\nIt repeats.';
const issue = {
  number: 7, title: 'Repeat stops', body: SPEC, lastEditedAt: '2026-12-01T09:00:00Z',
  labels: { nodes: [{ name: 'ready-for-agent' }] },
  userContentEdits: { nodes: [{ editedAt: '2026-12-01T09:00:00Z', diff: SPEC }, { editedAt: '2026-11-30T09:00:00Z', diff: 'repeat broke' }] },
  closedByPullRequestsReferences: { nodes: [
    { number: 8, merged: false, mergedAt: null, mergeCommit: null, files: { nodes: [] } },
    { number: 9, merged: true, mergedAt: '2026-12-01T10:00:00Z', mergeCommit: { oid: 'm'.repeat(40), parents: { nodes: [{ oid: 'b'.repeat(40) }] } },
      files: { nodes: [{ path: 'backend/src/tasks.ts' }, { path: 'backend/test/tasks.test.mjs' }, { path: 'changelog/updates/2026-12-01-a.md' }, { path: 'docs/BACKEND.md' }] } },
  ] },
};
const target = { name: 'o', evals: { gates: [{ match: '^backend/', gate: 'tsc', test: 'node --test' }, { match: '^android/', gate: 'gradle' }] } };
const diff = (files, added = 'x') => files.map((f) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n@@ -1 +1 @@\n+${added}`).join('\n');

test('buildCase: merged PR, base commit, spec at merge, hidden tests, gates', () => {
  const c = buildCase({ repo: 'o/app', issue, diff: 'REF', target });
  assert.equal(c.id, 'app-7');
  assert.equal(c.pr, 9);
  assert.equal(c.base, 'b'.repeat(40));
  assert.equal(c.spec, SPEC);
  assert.deepEqual(c.hidden, ['backend/test/tasks.test.mjs']);
  assert.equal(c.changelog, true);
  assert.deepEqual(c.gate, ['tsc']);
  assert.deepEqual(c.test, ['node --test']);
  assert.equal(c.tier, 'standard');
  assert.equal(c.public, false, 'a case is private unless the repo is public');
  assert.equal(buildCase({ repo: 'o/app', issue, diff: 'REF', target, isPrivate: false }).public, true);
  const t = buildCase({ repo: 'o/app', issue, diff: 'REF', target, kind: 'triage' });
  assert.equal(t.raw, 'repeat broke');
  assert.throws(() => buildCase({ repo: 'o/app', issue: { ...issue, closedByPullRequestsReferences: { nodes: [] } }, diff: '' }), /no merged PR/);
});

test('guessTier, isTestFile, gatesFor', () => {
  assert.equal(guessTier(['docs/a.md', 'README.md']), 'small');
  assert.equal(guessTier(['backend/migrations/0003.sql']), 'deep');
  assert.equal(guessTier(['a/x', 'b/x', 'c/x', 'd/x']), 'deep');
  assert.equal(guessTier(['web/x.ts'], ['model:small']), 'small');
  for (const f of ['backend/test/a.test.mjs', 'SeptenaCoreTests/AThing.swift', 'web/src/a.spec.tsx', 'host/test_x.py']) assert.ok(isTestFile(f), f);
  assert.ok(!isTestFile('backend/src/testing-utils.ts'));
  assert.deepEqual(gatesFor(['android/app/x.kt', 'backend/y.ts'], target.evals.gates).gate, ['tsc', 'gradle']);
});

test('the Septena target has eval gates and its repos resolve', () => {
  const t = targetFor('septena/site', loadTargets());
  assert.equal(t.name, 'septena');
  assert.ok(t.evals.gates.length >= 4);
});

test('specPaths and parseDiff', () => {
  assert.deepEqual(specPaths(SPEC), ['backend/src/tasks.ts', 'backend/test/']);
  const d = parseDiff(diff(['a/b.ts', 'c/d.ts'], 'const k = 1'));
  assert.deepEqual(d.files, ['a/b.ts', 'c/d.ts']);
  assert.deepEqual(d.added, ['const k = 1', 'const k = 1']);
});

test('ruleChecks: changelog, one commit, files in the spec, secrets, docs', () => {
  const c = buildCase({ repo: 'o/app', issue, diff: 'REF', target });
  const good = ruleChecks(c, { diff: diff(['backend/src/tasks.ts', 'backend/test/t.test.mjs', 'changelog/updates/x.md', 'docs/BACKEND.md']), commits: 1 });
  assert.deepEqual(good, { changelog: true, oneCommit: true, inSpec: true, extraFiles: [], noSecrets: true, docs: true });
  const bad = ruleChecks(c, { diff: diff(['backend/src/tasks.ts', 'web/x.ts'], 'key = "ghp_abcdefghijklmnopqrstuvwxyz0123456789"'), commits: 2 });
  assert.equal(bad.changelog, false);
  assert.equal(bad.oneCommit, false);
  assert.deepEqual(bad.extraFiles, ['web/x.ts']);
  assert.equal(bad.noSecrets, false);
  assert.equal(bad.docs, false);
  const none = ruleChecks({ spec: 'no paths', changelog: false }, { diff: diff(['a/b']), commits: 1 });
  assert.equal(none.inSpec, null);
  assert.equal(none.changelog, null);
});

test('parseJudge and score', () => {
  assert.deepEqual(parseJudge('PASS: does step 1 and 2.'), { pass: true, line: 'does step 1 and 2.' });
  assert.equal(parseJudge('FAIL: step 2 missing').pass, false);
  assert.equal(parseJudge('maybe').pass, null);
  const rules = { changelog: null, oneCommit: true, inSpec: true, extraFiles: [], noSecrets: true, docs: null };
  assert.deepEqual(score({ gate: true, hidden: null, rules, judge: { pass: true } }), { core: true, rules: true, judge: true, pass: true });
  assert.equal(score({ gate: false, hidden: true, rules, judge: { pass: true } }).pass, false);
  assert.equal(score({ gate: true, hidden: true, rules: { ...rules, oneCommit: false }, judge: { pass: true } }).pass, false);
});

test('the build prompt never holds the reference diff; the judge prompt does', () => {
  const c = buildCase({ repo: 'o/app', issue, diff: 'SECRET-REFERENCE-DIFF', target });
  assert.ok(!buildPrompt(c).includes('SECRET-REFERENCE-DIFF'));
  assert.ok(buildPrompt(c).includes('do not push'));
  assert.ok(judgePrompt(c, 'CANDIDATE').includes('SECRET-REFERENCE-DIFF'));
});

test('planCase: worktree at base, claude -p with the model, gate, hidden, judge on opus', () => {
  const c = buildCase({ repo: 'o/app', issue, diff: 'REF', target });
  const p = planCase(c, { profile: resolveProfile({ profile: 'haiku' }), work: '/w', repos: '/r' });
  const cmd = (s) => p.steps.find((x) => x.step === s).cmd;
  assert.match(cmd('worktree'), /worktree add --detach \/w\/app-7-haiku b{40}/);
  assert.match(cmd('build'), /^claude -p --model haiku --output-format json/);
  assert.equal(cmd('gate'), 'tsc');
  assert.match(cmd('hidden'), /git checkout m{40} -- backend\/test\/tasks\.test\.mjs && node --test/);
  assert.match(cmd('judge'), /--model opus/);
});

test('ledgerLine is a valid ledger line; summarizeResults by model and tier', () => {
  const r = { case: 'app-7', target: 'o', repo: 'o/app', issue: 7, tier: 'small', model: 'haiku', pass: true, core: true, tokensIn: 100, tokensOut: 50, turns: 4, costUsd: 0.1, judgeCostUsd: 0.05, wallSeconds: 60 };
  assert.equal(ledgerLine(r, '2026-12-03').outcome, 'pass');
  const rows = summarizeResults([r, { ...r, case: 'b', pass: false, core: false }, { ...r, model: 'opus', tier: 'deep' }]);
  assert.deepEqual(rows.map((x) => [x.model, x.tier, x.cases, x.pass]), [['haiku', 'small', 2, 0.5], ['opus', 'deep', 1, 1]]);
  assert.match(renderSummary(rows), /\| haiku \| small \| 2 \| 50% \| 50% \| 150 \| 0.15 \| 4 \|/);
});

test('harvested Septena cases load, and the dry run prints a plan and runs nothing', () => {
  const cases = readCases('evals/cases/septena/*.json');
  assert.ok(cases.length >= 10);
  for (const c of cases) assert.ok(c.base && c.merge && c.spec && c.reference && c.mergedAt, c.id);
  const r = spawnSync(process.execPath, ['tools/evals.mjs', 'run', '--profile', 'haiku', '--cases', 'evals/cases/septena/septena-11*.json', '--dry-run'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /dry run, profile haiku/);
  assert.match(r.stdout, /claude -p --model haiku/);
});

test('profiles: defaults, minimax with no key in the file, raw --model', () => {
  const profiles = loadProfiles();
  for (const n of ['haiku', 'sonnet', 'opus', 'minimax-m4']) assert.ok(profiles[n], n);
  for (const p of Object.values(profiles)) assert.deepEqual(profileProblems(p), [], p.name);
  const m = profiles['minimax-m4'];
  assert.equal(m.provider, 'minimax');
  assert.match(m.env.ANTHROPIC_BASE_URL, /^https:\/\/api\.minimax\.io\/anthropic$/);
  assert.ok(!JSON.stringify(m).match(/sk-|eyJ/), 'no key in the profile');
  assert.deepEqual(resolveProfile({ model: 'claude-x-1' }), { name: 'claude-x-1', provider: 'anthropic', model: 'claude-x-1', env: {} });
  assert.throws(() => resolveProfile({ profile: 'nope' }), /no profile nope/);
  assert.match(profileProblems({ name: 'bad', provider: 'x', model: 'm', env: { API_KEY: 'k' } }).join(), /keyFrom.*looks like a key/s);
});

test('profileEnv reads the key from env or Keychain at run time', () => {
  const m = loadProfiles()['minimax-m4'];
  const fromEnv = profileEnv(m, { MINIMAX_API_KEY: 'k1' }, () => '');
  assert.equal(fromEnv.ANTHROPIC_AUTH_TOKEN, 'k1');
  assert.match(fromEnv.ANTHROPIC_BASE_URL, /^https:/);
  assert.equal(profileEnv(m, {}, (svc) => (svc === 'minimax-api-key' ? 'k2' : '')).ANTHROPIC_AUTH_TOKEN, 'k2');
  assert.throws(() => profileEnv(m, {}, () => ''), /has no key/);
  assert.equal(profileEnv(resolveProfile({ profile: 'opus' }), { A: '1' }).A, '1');
});

test('a non-Anthropic profile refuses private or unmarked cases unless allowed', () => {
  const profiles = loadProfiles();
  const cases = [{ id: 'pub', public: true }, { id: 'priv', public: false }, { id: 'old' }];
  assert.deepEqual(privacyRefusals(cases, profiles['minimax-m4']), ['priv', 'old']);
  assert.deepEqual(privacyRefusals(cases, profiles['minimax-m4'], true), []);
  assert.deepEqual(privacyRefusals(cases, profiles.sonnet), []);
  const r = spawnSync(process.execPath, ['tools/evals.mjs', 'run', '--profile', 'minimax-m4', '--cases', 'tests/fixtures/evals-private-case.json', '--dry-run'], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /would send private or unmarked cases/);
});

test('every harvested case says whether it is public', () => {
  for (const c of readCases('evals/cases/*/*.json')) assert.equal(typeof c.public, 'boolean', c.id);
});
