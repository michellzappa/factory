import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { appIntakeHeaders, appIntakeKey, appIntakeVerify, checkAppIntakeSubmission } from '../lib/app-intake.ts';
import worker, { checkMessage, senderRef } from '../services/support/src/index.ts';

const KEY = 'ab'.repeat(32);
const TOKEN = '01'.repeat(32);
const ID = '3f0e7a54-6f0f-4f3b-9d8a-0d7c1c2b3a4d';
const good = { app: 'werk', token: TOKEN, id: ID, kind: 'correction', subject: 'joist, Polish: legar', text: 'We say belka.', platform: 'ios', version: '0.1.0', build: 12, language: 'pl' };

/** D1 on node:sqlite, with only the calls the service makes. */
function database() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../services/support/migrations/0001_messages.sql', import.meta.url), 'utf8'));
  const statement = (sql, values = []) => ({
    bind: (...v) => statement(sql, v),
    run: async () => db.prepare(sql).run(...values),
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    first: async () => db.prepare(sql).get(...values) ?? null,
  });
  return { prepare: statement, raw: db };
}

function setup(t, { inbox = 202, allow = () => true } = {}) {
  const sent = [];
  const state = { inbox };
  t.mock.method(globalThis, 'fetch', async (url, init) => { sent.push({ url, ...init }); return new Response(null, { status: state.inbox }); });
  t.mock.method(console, 'error', () => {});
  const env = { DB: database(), LIMIT: { limit: async ({ key }) => ({ success: allow(key) }) }, INBOX_ORIGIN: 'https://hq.example', APP_INTAKE_KEY: KEY };
  const post = async (path, body, headers = {}) => {
    const work = [];
    const raw = typeof body === 'string' ? body : JSON.stringify(body);
    const response = await worker.fetch(new Request(`https://support.example${path}`, { method: 'POST', body: raw, headers }), env, { waitUntil: (p) => work.push(p) });
    await Promise.all(work);
    return response;
  };
  return { env, sent, state, post };
}
const id = (n) => ID.slice(0, -2) + String(n).padStart(2, '0');

test('a message is stored, signed and forwarded without the token', async (t) => {
  const { sent, post } = setup(t);
  assert.equal((await post('/v1/support/messages', good)).status, 204);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, 'https://hq.example/api/support/app-intake');
  assert.ok(!sent[0].body.includes(TOKEN));
  assert.ok(await appIntakeVerify(appIntakeKey(KEY), 'intake', { timestamp: sent[0].headers['x-starlings-timestamp'], signature: sent[0].headers['x-starlings-signature'], rawBody: sent[0].body }));
  const checked = checkAppIntakeSubmission(JSON.parse(sent[0].body));
  assert.ok(checked.ok, checked.errors?.join());
  assert.equal(checked.value.text, 'joist, Polish: legar\n\nWe say belka.');
  assert.deepEqual(checked.value.report.labels, ['WERK', 'correction', 'pl']);
  assert.equal(checked.value.reporter.ref, await senderRef('werk', TOKEN));
});

test('the same id twice is one message', async (t) => {
  const { sent, post } = setup(t);
  await post('/v1/support/messages', good);
  assert.equal((await post('/v1/support/messages', good)).status, 204);
  assert.equal(sent.length, 1);
});

test('a reply shows in the thread of its sender only', async (t) => {
  const { post } = setup(t);
  await post('/v1/support/messages', good);
  const raw = JSON.stringify({ message_id: 'r1', reporter_ref: await senderRef('werk', TOKEN), text: 'Thanks, changed.', author: { name: 'mz' } });
  const headers = await appIntakeHeaders(appIntakeKey(KEY), 'reply', raw);
  assert.equal((await post('/v1/support/replies', raw, headers)).status, 204);
  assert.equal((await post('/v1/support/replies', raw, headers)).status, 204);
  const mine = await (await post('/v1/support/thread', { app: 'werk', token: TOKEN })).json();
  assert.deepEqual(mine.messages.map((m) => [m.from, m.text]), [['me', 'We say belka.'], ['team', 'Thanks, changed.']]);
  assert.ok(!JSON.stringify(mine).includes('mz'));
  assert.deepEqual(await (await post('/v1/support/thread', { app: 'werk', token: '02'.repeat(32) })).json(), { messages: [] });
});

test('a reply needs a signature and a known sender', async (t) => {
  const { post } = setup(t);
  const raw = JSON.stringify({ message_id: 'r1', reporter_ref: 'werk:nobody', text: 'x', author: { name: 'mz' } });
  assert.equal((await post('/v1/support/replies', raw)).status, 401);
  assert.equal((await post('/v1/support/replies', raw, await appIntakeHeaders(appIntakeKey(KEY), 'intake', raw))).status, 401);
  assert.equal((await post('/v1/support/replies', raw, await appIntakeHeaders(appIntakeKey(KEY), 'reply', raw))).status, 404);
});

test('a message waits when Starlings is down, and goes later', async (t) => {
  const { env, sent, state, post } = setup(t, { inbox: 503 });
  assert.equal((await post('/v1/support/messages', good)).status, 204);
  await post('/v1/support/thread', { app: 'werk', token: TOKEN });
  assert.equal(sent.length, 1, 'not again within ten minutes');
  env.DB.raw.exec('UPDATE messages SET tried_at = tried_at - 700000');
  state.inbox = 200;
  await post('/v1/support/thread', { app: 'werk', token: TOKEN });
  await post('/v1/support/thread', { app: 'werk', token: TOKEN });
  assert.equal(sent.length, 2);
});

test('limits: a minute, a day, and an old message goes', async (t) => {
  let open = true;
  const { env, post } = setup(t, { allow: () => open });
  for (let n = 0; n < 30; n++) assert.equal((await post('/v1/support/messages', { ...good, id: id(n) })).status, 204);
  assert.equal((await post('/v1/support/messages', { ...good, id: id(30) })).status, 429);
  env.DB.raw.exec(`UPDATE messages SET at = at - ${366 * 86400000}`);
  assert.equal((await post('/v1/support/messages', { ...good, id: id(31) })).status, 204);
  assert.equal(env.DB.raw.prepare('SELECT COUNT(*) AS n FROM messages').get().n, 1);
  open = false;
  assert.equal((await post('/v1/support/messages', { ...good, id: id(32) })).status, 429);
});

test('a bad message is refused', async (t) => {
  const { sent, post } = setup(t);
  for (const bad of [{ app: 'other' }, { app: 'constructor' }, { token: 'x' }, { id: '1' }, { kind: 'spam' }, { text: ' ' }, { text: 'a'.repeat(4001) }, { platform: 'windows' }, { language: '<b>' }, { build: 1.5 }, { email: 'a@b.c' }]) {
    assert.equal(checkMessage({ ...good, ...bad }).ok, false, JSON.stringify(bad).slice(0, 60));
  }
  assert.equal((await post('/v1/support/messages', '{')).status, 400);
  assert.equal((await post('/v1/support/messages', 'x'.repeat(40_000))).status, 413);
  assert.equal((await post('/v1/other', '{}')).status, 404);
  assert.equal(sent.length, 0);
});
