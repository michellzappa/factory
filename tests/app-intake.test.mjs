import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  appIntakeKey, appIntakeSign, appIntakeVerify, appIntakeHeaders,
  checkAppIntakeSubmission, checkAppIntakeReply, APP_INTAKE_SIGNATURE_HEADER, APP_INTAKE_TIMESTAMP_HEADER,
} from '../lib/app-intake.ts';
import { createHmac } from 'node:crypto';

const HEX = 'ab'.repeat(32);

test('key: 64 hex only', () => {
  assert.equal(appIntakeKey('xyz'), null);
  assert.equal(appIntakeKey(undefined), null);
  assert.equal(appIntakeKey(HEX).byteLength, 32);
});

test('signature matches Starlings: hex HMAC-SHA256 of direction.timestamp.body with the decoded key', async () => {
  const key = appIntakeKey(HEX);
  const body = '{"a":1}';
  const expected = createHmac('sha256', Buffer.from(HEX, 'hex')).update(`intake.1700000000000.${body}`).digest('hex');
  assert.equal(await appIntakeSign(key, 'intake', '1700000000000', body), expected);
});

test('verify: good, wrong direction, stale, tampered', async () => {
  const key = appIntakeKey(HEX);
  const now = 1_700_000_000_000;
  const body = '{"x":true}';
  const h = await appIntakeHeaders(key, 'reply', body, now);
  const ts = h[APP_INTAKE_TIMESTAMP_HEADER], sig = h[APP_INTAKE_SIGNATURE_HEADER];
  assert.equal(await appIntakeVerify(key, 'reply', { timestamp: ts, signature: sig, rawBody: body, now }), true);
  assert.equal(await appIntakeVerify(key, 'intake', { timestamp: ts, signature: sig, rawBody: body, now }), false);
  assert.equal(await appIntakeVerify(key, 'reply', { timestamp: ts, signature: sig, rawBody: body, now: now + 6 * 60_000 }), false);
  assert.equal(await appIntakeVerify(key, 'reply', { timestamp: ts, signature: sig, rawBody: body + ' ', now }), false);
  assert.equal(await appIntakeVerify(key, 'reply', { timestamp: null, signature: sig, rawBody: body, now }), false);
});

test('submission: a report normalizes', () => {
  const r = checkAppIntakeSubmission({
    message_id: ' m1 ', kind: 'report', text: ' it broke ',
    reporter: { ref: 'u1', email: 'A@B.CO', name: '' },
    report: { platform: 'ios', build: 812, labels: null, attachments_url: 'https://api.example/admin/x' },
  });
  assert.equal(r.ok, true);
  assert.deepEqual(r.value, {
    message_id: 'm1', kind: 'report', text: 'it broke',
    reporter: { ref: 'u1', email: 'a@b.co' },
    report: { platform: 'ios', build: 812, labels: [], has_logs: false, screenshot_count: 0, attachments_url: 'https://api.example/admin/x' },
  });
});

test('submission: refusals', () => {
  const bad = (v) => assert.equal(checkAppIntakeSubmission(v).ok, false);
  bad(null);
  bad({ message_id: 'm', kind: 'report', text: 't', reporter: { ref: 'u' } });
  bad({ message_id: 'm', kind: 'message', text: 't', reporter: { ref: 'u' }, report: { platform: 'ios' } });
  bad({ message_id: 'm', kind: 'message', text: 't', reporter: { ref: 'u' }, extra: 1 });
  bad({ message_id: 'm', kind: 'report', text: 't', reporter: { ref: 'u' }, report: { platform: 'symbian' } });
  bad({ message_id: 'm', kind: 'report', text: 't', reporter: { ref: 'u' }, report: { platform: 'ios', attachments_url: 'http://x.y' } });
  bad({ message_id: 'm', kind: 'message', text: 'x'.repeat(10_001), reporter: { ref: 'u' } });
});

test('reply', () => {
  assert.equal(checkAppIntakeReply({ message_id: 'm', reporter_ref: 'u', text: 'hi', author: { name: 'Ana' } }).ok, true);
  assert.equal(checkAppIntakeReply({ message_id: 'm', reporter_ref: 'u', text: 'hi', author: {} }).ok, false);
  assert.equal(checkAppIntakeReply({ message_id: 'm', reporter_ref: 'u', text: '', author: { name: 'A' } }).ok, false);
});
