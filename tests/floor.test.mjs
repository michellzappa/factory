import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blobSha, checkRepo, inRegistry, repoList } from '../tools/floor.mjs';

const ctx = (files, tools = {}) => ({
  paths: Object.keys(files),
  tools,
  sha: (p) => blobSha(Buffer.from(files[p])),
  read: (p) => files[p],
});
const gaps = (results) => results.filter((r) => r.status === 'gap').map((r) => r.item);

test('blobSha is the git blob sha', () => {
  assert.equal(blobSha(Buffer.from('hello\n')), 'ce013625030ba8dba906f756967f9e9ca394464a');
});

test('a service repo has no release items', () => {
  const found = checkRepo(ctx({ 'AGENTS.md': 'x', 'CLAUDE.md': '@AGENTS.md', 'SECURITY.md': 'x', 'scripts/verify': 'x' }));
  assert.deepEqual(gaps(found), []);
  assert.ok(!found.some((r) => r.item === 'release-cut'));
});

test('an app repo gets the release items, and an old vendored tool is a gap', () => {
  const found = checkRepo(
    ctx({ 'android/app/src/main/AndroidManifest.xml': 'x', 'vendor/factory/changelog.mjs': 'old' }, { 'changelog.mjs': blobSha(Buffer.from('new')) }),
  );
  for (const item of ['release-cut', 'versioning', 'android-release', 'shared-tools']) assert.ok(gaps(found).includes(item), item);
});

test('an app that calls the factory Play workflow meets android-release', () => {
  const found = checkRepo(
    ctx({
      'android/app/src/main/AndroidManifest.xml': 'x',
      '.github/workflows/android-release.yml': 'uses: michellzappa/factory/.github/workflows/play-release.yml@main',
    }),
  );
  assert.equal(found.find((r) => r.item === 'android-release').status, 'ok');
});

test('an exception is not a gap, and keeps its reason', () => {
  const found = checkRepo(ctx({ 'android/app/src/main/AndroidManifest.xml': 'x' }), { exceptions: { 'android-release': 'No store yet.' } });
  assert.deepEqual(found.find((r) => r.item === 'android-release'), { item: 'android-release', status: 'exception', note: 'No store yet.' });
});

test('a light repo gets only its standards, and needs CI, not a verify script', () => {
  const found = checkRepo(ctx({ '.github/workflows/ci.yml': 'on: [pull_request]' }), { apply: ['gates'] });
  assert.deepEqual(found, [{ item: 'gate', status: 'ok', note: null }]);
});

test('studio-page: an app that ships is in the registry of the studio site', () => {
  const registry = 'links: [repo("lift")], activity: ["michellzappa/werk"], href: "https://github.com/bipe-chat/bipe-app"';
  assert.ok(inRegistry(registry, 'michellzappa/lift'));
  assert.ok(inRegistry(registry, 'michellzappa/werk'));
  assert.ok(inRegistry(registry, 'bipe-chat/bipe-app'));
  assert.ok(!inRegistry(registry, 'michellzappa/clip'));
  assert.ok(!inRegistry(registry, 'other/lift'));
  assert.ok(!inRegistry(registry, 'michellzappa/wer'));
  const app = { ...ctx({ 'project.yml': 'x' }), registry };
  const studio = (c, o) => checkRepo(c, o).find((r) => r.item === 'studio-page');
  assert.equal(studio({ ...app, repo: 'michellzappa/werk' }).status, 'ok');
  assert.equal(studio({ ...app, repo: 'michellzappa/clip' }, { apply: ['agents'] }).status, 'gap');
  assert.equal(studio({ ...app, repo: 'michellzappa/clip', ships: false }, { apply: ['agents'] }), undefined);
});

test('repoList takes each repo once and drops skipped repos', () => {
  const list = repoList({
    targets: [{ name: 'a', tracker: 'o/t', issueRepos: ['o/t'], codeRepos: ['o/c'] }],
    light: { repos: [{ repo: 'o/l', apply: ['agents'] }] },
    floor: { skip: { 'o/t': 'tracker only' }, exceptions: {} },
  });
  assert.deepEqual(list.map((r) => r.repo), ['o/c', 'o/l']);
});
