import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkRepo, gaps, globToRegExp, mapProblems, prCheck, render, writeRepo } from '../tools/features.mjs';

const good = () => ({
  surfaces: [
    { id: 'mac', name: 'Mac', job: 'Run the app.' },
    { id: 'cli', name: 'Command line', job: 'Every capability.' },
  ],
  features: [
    { id: 'search', name: 'Search', area: 'Find', surfaces: { mac: 'ships', cli: 'ships' } },
    { id: 'theater', name: 'Theater', area: 'Watch', surfaces: { mac: 'partial', cli: 'no' }, notes: 'Links only.', refs: ['app#12'] },
    { id: 'tags', name: 'Tags | labels', area: 'Find', surfaces: { mac: 'planned', cli: 'planned' }, refs: ['app#13'] },
  ],
});

const repo = (map) => {
  const root = mkdtempSync(join(tmpdir(), 'features-'));
  writeFileSync(join(root, 'features.json'), JSON.stringify(map, null, 2));
  return root;
};

test('a good file passes, and check needs FEATURES.md first', () => {
  const root = repo(good());
  assert.deepEqual(mapProblems(good()), []);
  assert.match(checkRepo(root)[0], /FEATURES\.md: missing/);
  assert.equal(writeRepo(root), 3);
  assert.deepEqual(checkRepo(root), []);
});

test('a missing surface fails', () => {
  const map = good();
  delete map.features[0].surfaces.cli;
  assert.match(mapProblems(map).join('\n'), /lists no status for surface "cli"/);
});

test('an unknown surface and a bad status fail', () => {
  const map = good();
  map.features[0].surfaces.web = 'ships';
  map.features[1].surfaces.cli = 'maybe';
  const text = mapProblems(map).join('\n');
  assert.match(text, /surface "web" is not in "surfaces"/);
  assert.match(text, /cli is "maybe"/);
});

test('partial or planned without a ref fails', () => {
  const map = good();
  map.features[1].refs = [];
  assert.match(mapProblems(map).join('\n'), /mac is partial or planned and the feature has no ref/);
  map.features[1].refs = ['not a ref'];
  assert.match(mapProblems(map).join('\n'), /refs is a list of repo#12/);
});

test('a duplicate id fails', () => {
  const map = good();
  map.features[1].id = 'search';
  assert.match(mapProblems(map).join('\n'), /id "search" appears twice/);
});

test('an em dash and an unknown field fail', () => {
  const map = good();
  map.features[0].notes = 'a — b';
  map.features[0].extra = 1;
  const text = mapProblems(map).join('\n');
  assert.match(text, /no em dashes in notes/);
  assert.match(text, /unknown field "extra"/);
});

test('a stale FEATURES.md fails, and bad JSON fails', () => {
  const root = repo(good());
  writeRepo(root);
  const map = good();
  map.features[0].surfaces.cli = 'no';
  writeFileSync(join(root, 'features.json'), JSON.stringify(map));
  assert.match(checkRepo(root)[0], /out of date/);
  writeFileSync(join(root, 'features.json'), '{');
  assert.match(checkRepo(root)[0], /not valid JSON/);
});

test('render writes a table per area with marks and a legend', () => {
  const text = render(good());
  assert.match(text, /^# Features/);
  assert.match(text, /\| Mac \(`mac`\) \| Run the app\. \|/);
  assert.match(text, /Legend: ✓ ships, ◐ partial, ○ planned, – no/);
  assert.match(text, /## Find\n\n\| Feature \| Mac \| Command line \| Notes \|/);
  assert.match(text, /\| Search \| ✓ \| ✓ \| {2}\|/);
  assert.match(text, /\| Theater \| ◐ \| – \| Links only\. app#12 \|/);
  assert.match(text, /Tags \\\| labels/);
  assert.ok(text.indexOf('## Find') < text.indexOf('## Watch'));
});

test('a summary renders first in the last column, which it names', () => {
  const map = good();
  map.features[1].summary = 'Plays the title full screen.';
  assert.deepEqual(mapProblems(map), []);
  const text = render(map);
  assert.match(text, /\| Feature \| Mac \| Command line \| What it does \|/);
  assert.match(text, /\| Theater \| ◐ \| – \| Plays the title full screen\. Links only\. app#12 \|/);
  map.features[1].summary = ' ';
  assert.match(mapProblems(map).join('\n'), /summary is a non-empty string/);
  map.features[1].summary = 'a — b';
  assert.match(mapProblems(map).join('\n'), /no em dashes in summary/);
});

test('gaps lists partial and planned cells with refs', () => {
  assert.deepEqual(gaps(good()), [
    { feature: 'theater', surface: 'mac', status: 'partial', refs: ['app#12'] },
    { feature: 'tags', surface: 'mac', status: 'planned', refs: ['app#13'] },
    { feature: 'tags', surface: 'cli', status: 'planned', refs: ['app#13'] },
  ]);
});

test('a config file moves the input and output names', () => {
  const root = repo(good());
  writeFileSync(join(root, 'features.config.json'), JSON.stringify({ file: 'features.json', output: 'docs/F.md' }));
  assert.match(checkRepo(root)[0], /docs\/F\.md: missing/);
  assert.equal(readFileSync(join(root, 'features.json'), 'utf8').length > 0, true);
});

const withPaths = () => {
  const map = good();
  map.surfaces[0].paths = ['Sources/Mac/**'];
  map.surfaces[1].paths = ['Sources/Cli/**', 'cli/*.swift'];
  return map;
};
const config = { file: 'features.json', output: 'FEATURES.md' };

test('globs: ** crosses folders, * does not', () => {
  assert.ok(globToRegExp('Sources/Mac/**').test('Sources/Mac/a/b.swift'));
  assert.ok(globToRegExp('Sources/**/x.swift').test('Sources/x.swift'));
  assert.ok(globToRegExp('cli/*.swift').test('cli/a.swift'));
  assert.ok(!globToRegExp('cli/*.swift').test('cli/a/b.swift'));
  assert.ok(!globToRegExp('a.b').test('axb'));
});

test('paths must be a non-empty list of text', () => {
  const map = good();
  map.surfaces[0].paths = [];
  assert.match(mapProblems(map).join('\n'), /paths is a non-empty list/);
  assert.deepEqual(mapProblems(withPaths()), []);
});

test('pr gate: a surface change with no map change fails', () => {
  const r = prCheck(withPaths(), config, ['Sources/Mac/A.swift'], 'Fix a thing');
  assert.equal(r.problems.length, 2);
  assert.deepEqual(r.touched, ['mac']);
  assert.deepEqual(r.untouched, ['cli']);
});

test('pr gate: a map change, or Parity: none, passes', () => {
  assert.deepEqual(prCheck(withPaths(), config, ['Sources/Mac/A.swift', 'features.json'], '').problems, []);
  assert.deepEqual(prCheck(withPaths(), config, ['Sources/Mac/A.swift'], 'Text\n\nParity: none\n').problems, []);
  assert.deepEqual(prCheck(withPaths(), config, ['README.md'], '').problems, []);
});

test('pr gate: a map with no paths never fails', () => {
  assert.deepEqual(prCheck(good(), config, ['Sources/Mac/A.swift'], '').problems, []);
});
