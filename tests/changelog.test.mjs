import assert from 'node:assert/strict';
import test from 'node:test';
import { missingUpdate, parseUpdate, readConfig, releaseNotes, serializeUpdate, splitBody, updateProblems } from '../tools/changelog.mjs';

const config = (extra = {}) => ({ ...readConfig('/nonexistent'), ...extra });
const file = (front, body = '**It works.** Detail.') => `---\n${front}\n---\n\n${body}\n`;
const good = 'id: 2026-12-01-a\ndate: 2026-12-01\nkind: fixed\nplatforms: [ios]\nrefs: [app#1, adr-0002]';

test('a good update has no problems', () => {
  assert.deepEqual(updateProblems('2026-12-01-a.md', parseUpdate(file(good)), config()), []);
});

test('strict rules apply from strictFrom only', () => {
  const legacy = parseUpdate(file('id: 2026-01-01-a\ndate: 2026-01-01\nkind: new\nrefs: []', 'Plain text — no headline.'));
  assert.deepEqual(updateProblems('2026-01-01-a.md', legacy, config({ strictFrom: '2026-06-01' })), []);
  const problems = updateProblems('2026-01-01-a.md', legacy, config());
  assert.ok(problems.some((p) => p.includes('platforms')));
  assert.ok(problems.some((p) => p.includes('bold headline')));
  assert.ok(problems.some((p) => p.includes('em dash')));
});

test('version, area and unknown fields follow the config', () => {
  const u = parseUpdate(file(`${good}\nversion: 1.2.3\narea: calls\nbuild: 4`));
  const none = updateProblems('2026-12-01-a.md', u, config());
  assert.equal(none.length, 3);
  const allowed = updateProblems('2026-12-01-a.md', u, config({ version: 'stamped', area: 'required', areas: ['calls'], extraFields: ['build'] }));
  assert.deepEqual(allowed, []);
});

test('serialize round-trips', () => {
  const u = parseUpdate(file(good));
  assert.deepEqual(parseUpdate(serializeUpdate(u)), u);
});

test('splitBody separates the headline', () => {
  assert.deepEqual(splitBody('**Head.** More\ntext.'), { headline: 'Head.', detail: 'More text.' });
  assert.deepEqual(splitBody('No bold'), { headline: 'No bold', detail: null });
});

test('missingUpdate needs a file for app code', () => {
  const c = config({ appPaths: { ios: ['ios/'] }, ignorePaths: [/\/Tests\//], skipTitle: /^Regenerate/i });
  const base = { paths: ['ios/App.swift'], added: [] };
  assert.match(missingUpdate(base, c), /ios/);
  assert.equal(missingUpdate({ ...base, added: ['changelog/updates/x.md'] }, c), null);
  assert.equal(missingUpdate({ ...base, body: 'text\nChangelog: none\n' }, c), null);
  assert.equal(missingUpdate({ ...base, messages: ['fix\n\nChangelog: none'] }, c), null);
  assert.equal(missingUpdate({ ...base, title: 'Regenerate from shared' }, c), null);
  assert.equal(missingUpdate({ paths: ['ios/Tests/A.swift'], added: [] }, c), null);
  assert.equal(missingUpdate({ paths: ['docs/a.md'], added: [] }, c), null);
});

test('release notes group by kind', () => {
  const updates = [
    parseUpdate(file(good)),
    parseUpdate(file(good.replace('kind: fixed', 'kind: new'), '**Export**')),
  ];
  assert.equal(releaseNotes(updates, 'next', { plain: true }), '• Export.\n• It works. Detail.');
  assert.match(releaseNotes(updates, 'next'), /### Added[\s\S]*### Fixed/);
  assert.equal(releaseNotes(updates, '9.9.9'), '');
});
