import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { client, notesFrom, upload } from '../tools/play.mjs';

const fake = (draftApp) => {
  const calls = [];
  let status;
  const fetchFn = async (url, init) => {
    const path = url.replace('https://androidpublisher.googleapis.com', '');
    calls.push(`${init.method} ${path}`);
    if (path.includes('/tracks/')) status = JSON.parse(init.body).releases[0].status;
    const refused = draftApp && path.endsWith(':commit') && status !== 'draft';
    const body = refused ? 'Only releases with status draft may be created on draft app.' : path.endsWith('/edits') ? '{"id":"e1"}' : '{"versionCode":7}';
    return { ok: !refused, status: refused ? 400 : 200, text: async () => body };
  };
  return { calls, call: client('token', fetchFn) };
};

test('upload puts the bundle on the track and commits', async () => {
  const { calls, call } = fake(false);
  assert.deepEqual(await upload(call, 'a.b', Buffer.from('aab'), 'internal'), { versionCode: '7', status: 'completed' });
  assert.equal(calls.length, 4);
  assert.match(calls[3], /edits\/e1:commit$/);
});

test('a draft app gets a draft release, and the refused edit is deleted', async () => {
  const { calls, call } = fake(true);
  assert.equal((await upload(call, 'a.b', Buffer.from('aab'), 'internal')).status, 'draft');
  assert.ok(calls.some((c) => c.startsWith('DELETE ')));
});

test('an unknown track sends nothing', async () => {
  const { calls, call } = fake(false);
  await assert.rejects(upload(call, 'a.b', Buffer.from('aab'), 'nightly'), /use one of/);
  assert.equal(calls.length, 0);
});

test('the release carries the app name and notes, one per language file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'notes-'));
  writeFileSync(join(dir, 'en-US.txt'), 'Fixed a crash.\n');
  writeFileSync(join(dir, 'pt-BR.txt'), '\n');
  let sent;
  const call = client('token', async (url, init) => {
    if (url.includes('/tracks/')) sent = JSON.parse(init.body).releases[0];
    return { ok: true, status: 200, text: async () => (url.endsWith('/edits') ? '{"id":"e1"}' : '{"versionCode":7}') };
  });
  await upload(call, 'a.b', Buffer.from('aab'), 'beta', { name: '1.2.0 (7)', notes: notesFrom(dir) });
  assert.equal(sent.name, '1.2.0 (7)');
  assert.deepEqual(sent.releaseNotes, [{ language: 'en-US', text: 'Fixed a crash.' }]);
});

test('notes over the Play limit stop the upload', () => {
  const dir = mkdtempSync(join(tmpdir(), 'notes-'));
  writeFileSync(join(dir, 'en-US.txt'), 'x'.repeat(501));
  assert.throws(() => notesFrom(dir), /500 characters/);
});
