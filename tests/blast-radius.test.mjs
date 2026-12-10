import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kind, loadTargets, parseDiff, render, score, targetOf } from '../tools/blast-radius.mjs';

const fx = (name) => parseDiff(readFileSync(new URL(`./fixtures/blast-radius/${name}.diff`, import.meta.url), 'utf8'));
const why = (r) => r.reasons.map((x) => `${x.level}: ${x.why}`).join('\n');

test('parseDiff: status and line counts', () => {
  const files = fx('new-workflow');
  assert.deepEqual(files.map((f) => [f.path, f.status, f.added]), [['.github/workflows/release-check.yml', 'A', 12], ['scripts/check-release.sh', 'A', 3]]);
  assert.equal(fx('delete-route')[0].status, 'D');
});

test('a PR that adds a CI workflow is high (bipe-app#717)', () => {
  const r = score(fx('new-workflow'));
  assert.equal(r.level, 'high');
  assert.match(why(r), /adds a CI workflow/);
});

test('docs and changelog only is low', () => {
  const r = score(fx('docs-only'));
  assert.equal(r.level, 'low');
  assert.match(why(r), /only docs, changelog|only changelog, docs/);
});

test('user-visible UI is medium; two platforms is medium', () => {
  assert.equal(score(fx('ui-change')).level, 'medium');
  const r = score(fx('two-platforms'));
  assert.equal(r.level, 'medium');
  assert.match(why(r), /more than one platform \(ios, android\)/);
});

test('a new dependency is high; a script edit with tests is low', () => {
  assert.match(why(score(fx('dependency'))), /high: changes a dependency in package.json/);
  const r = score(fx('script-change'));
  assert.equal(r.level, 'low', why(r));
});

test('deleting a public route is high', () => {
  assert.match(why(score(fx('delete-route'))), /deletes a public route/);
});

test('size limits make a change medium', () => {
  const big = Array.from({ length: 16 }, (_, i) => ({ path: `tools/t${i}.mjs`, status: 'M', added: 1, removed: 0, lines: ['x'] }));
  assert.match(why(score(big)), /more than 15 files/);
  assert.match(why(score([{ path: 'tools/a.mjs', status: 'M', added: 401, removed: 0, lines: [] }])), /more than 400 lines/);
});

test('auth: code is high, a test or doc about it is not', () => {
  assert.equal(score([{ path: 'src/auth/session.ts', status: 'M', added: 1, removed: 1, lines: [] }]).level, 'high');
  assert.equal(score([{ path: 'host/test_auth.py', status: 'M', added: 1, removed: 1, lines: [] }]).level, 'low');
  assert.equal(score([{ path: 'docs/auth.md', status: 'M', added: 1, removed: 1, lines: [] }]).level, 'low');
});

test('target riskPaths make a path high, per repo', () => {
  const riskPaths = [{ match: '^firmware/', why: 'firmware' }, { repo: 'o/other', match: '.', why: 'all of other' }];
  const f = [{ path: 'firmware/main.c', status: 'M', added: 1, removed: 1, lines: [] }];
  assert.match(why(score(f, { riskPaths, repo: 'o/app' })), /target risk path: firmware/);
  const d = [{ path: 'docs/x.md', status: 'M', added: 1, removed: 1, lines: [] }];
  assert.equal(score(d, { riskPaths, repo: 'o/app' }).level, 'low');
  assert.equal(score(d, { riskPaths, repo: 'o/other' }).level, 'high');
});

test('the playbooks: every target has riskPaths, and a repo finds its target', () => {
  const targets = loadTargets();
  for (const [n, t] of Object.entries(targets)) assert.ok(Array.isArray(t.riskPaths) && t.riskPaths.length, n);
  assert.equal(targetOf('bipe-chat/bipe-app', targets), 'bipe');
  assert.equal(targetOf('michellzappa/headroom', targets), 'headroom');
  const h = score([{ path: 'firmware/src/main.cpp', status: 'M', added: 1, removed: 1, lines: [] }], { riskPaths: targets.headroom.riskPaths, repo: 'michellzappa/headroom' });
  assert.equal(h.level, 'high');
});

test('kind and render', () => {
  assert.equal(kind('changelog/updates/x.md'), 'changelog');
  assert.equal(kind('Tests/FooTests.swift'), 'test');
  assert.equal(kind('Resources/Localizable.xcstrings'), 'copy');
  assert.equal(kind('src/a.ts'), 'code');
  assert.match(render(score(fx('new-workflow'))), /^high\n- high: adds a CI workflow/);
});

test('a riskPath with level medium makes a path medium; a high rule still wins (septena registry)', () => {
  const riskPaths = [
    { match: '^registry/plans[^/]*\\.json$', why: 'plans' },
    { match: '^registry/', level: 'medium', why: 'registry' },
  ];
  const copy = [{ path: 'registry/l10n/en.json', status: 'M', added: 1, removed: 1, lines: [] }];
  assert.equal(score(copy, { riskPaths }).level, 'medium');
  const plans = [{ path: 'registry/plans.json', status: 'M', added: 1, removed: 1, lines: [] }];
  assert.equal(score(plans, { riskPaths }).level, 'high');
});
