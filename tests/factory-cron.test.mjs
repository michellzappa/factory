import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  acquireLock, claudeArgs, decide, loadSchedule, localParts, lockHolder, nextSlot, outcome, overlaps,
  plist, prompt, releaseLock, startedSlots, statusRows, targetNames, validate,
} from '../tools/factory-cron.mjs';

const ALL = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const run = (o) => ({ target: 'bipe', time: '01:00', days: ALL, budgetHours: 3, model: 'sonnet', cwd: '~/Dev/Bipe', enabled: true, ...o });
const sched = (runs, o) => ({ timezone: 'Europe/Amsterdam', paused: false, gapMinutes: 60, graceMinutes: 120, runs, ...o });
const TARGETS = ['bipe', 'headroom', 'septena', 'starlings'];
// 2026-12-03 is a Thursday.
const at = (date, time) => ({ date, dow: 'thu', minutes: Number(time.slice(0, 2)) * 60 + Number(time.slice(3)), key: `${date} ${time}` });

test('ops/schedule.json is valid: known targets, no overlap between enabled runs', () => {
  assert.deepEqual(validate(loadSchedule(), targetNames()), []);
});

test('validate: each bad field, an unknown target, a repeated target', () => {
  assert.deepEqual(validate(sched([run()]), TARGETS), []);
  assert.match(validate(sched([run({ target: 'nope' })]), TARGETS)[0], /target must be one of/);
  assert.match(validate(sched([run(), run()]), TARGETS)[0], /listed twice/);
  assert.match(validate(sched([run({ time: '25:00' })]), TARGETS)[0], /HH:MM/);
  assert.match(validate(sched([run({ days: ['mon', 'mon'] })]), TARGETS)[0], /days/);
  assert.match(validate(sched([run({ model: 'gpt' })]), TARGETS)[0], /model/);
  assert.match(validate(sched([run({ budgetHours: 0 })]), TARGETS)[0], /budgetHours/);
  assert.match(validate(sched([run({ cwd: 'Dev/Bipe' })]), TARGETS)[0], /cwd/);
  assert.match(validate(sched([run({ extra: 1 })]), TARGETS)[0], /unknown field extra/);
  assert.match(validate(sched([run()], { timezone: 'Mars/Base' }), TARGETS)[0], /timezone/);
  assert.match(validate(sched([run()], { paused: 'no' }), TARGETS)[0], /paused/);
});

test('overlaps: budget plus gap, across midnight and the week end, enabled runs only', () => {
  // headroom 21:00 + 3 h + 1 h ends 01:00: bipe at 01:00 is clear, at 00:30 is not.
  assert.deepEqual(overlaps(sched([run({ target: 'headroom', time: '21:00' }), run()])), []);
  assert.equal(overlaps(sched([run({ target: 'headroom', time: '21:00' }), run({ time: '00:30' })])).length, 1);
  // Sunday 23:00 runs into Monday 01:00.
  assert.equal(overlaps(sched([run({ target: 'headroom', time: '23:00', days: ['sun'] }), run({ days: ['mon'] })])).length, 1);
  assert.deepEqual(overlaps(sched([run({ target: 'headroom', time: '23:00', days: ['sat'] }), run({ days: ['mon'] })])), []);
  // A disabled run never counts.
  assert.deepEqual(overlaps(sched([run({ target: 'septena', time: '05:30', budgetHours: 2 }), run({ target: 'starlings', time: '06:00', enabled: false })])), []);
  assert.equal(overlaps(sched([run({ target: 'septena', time: '05:30', budgetHours: 2 }), run({ target: 'starlings', time: '06:00' })])).length, 1);
});

test('localParts reads the wall clock in the zone, DST included', () => {
  assert.deepEqual(localParts(new Date('2026-12-03T00:30:00Z'), 'Europe/Amsterdam'), { date: '2026-12-03', dow: 'thu', minutes: 90, key: '2026-12-03 01:30' });
  assert.equal(localParts(new Date('2026-07-01T23:30:00Z'), 'Europe/Amsterdam').key, '2026-07-02 01:30');
});

test('startedSlots: today and yesterday, only days in the list', () => {
  assert.deepEqual(startedSlots(run(), at('2026-12-03', '01:30')).map((s) => [s.key, s.lateness]), [['2026-12-02 01:00', 1470], ['2026-12-03 01:00', 30]]);
  assert.deepEqual(startedSlots(run({ days: ['tue'] }), at('2026-12-03', '00:30')).map((s) => s.key), []);
  assert.deepEqual(startedSlots(run({ time: '23:30', days: ['wed'] }), at('2026-12-03', '00:30')).map((s) => [s.key, s.lateness]), [['2026-12-02 23:30', 60]]);
});

test('decide: due inside the grace, once per slot', () => {
  const s = sched([run()]);
  const d = decide(s, { runs: {} }, at('2026-12-03', '01:10'));
  assert.equal(d.start.run.target, 'bipe');
  assert.equal(d.start.slot, '2026-12-03 01:00');
  assert.equal(decide(s, { runs: { bipe: { lastSlot: '2026-12-03 01:00' } } }, at('2026-12-03', '01:25')).start, null);
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '00:50')).start?.slot, undefined);
});

test('decide: a missed slot (mini asleep) is skipped and reported, not run', () => {
  const s = sched([run()]);
  const d = decide(s, { runs: { bipe: { lastSlot: '2026-12-02 01:00' } } }, at('2026-12-03', '03:30'));
  assert.equal(d.start, null);
  assert.deepEqual(d.missed, [{ target: 'bipe', slot: '2026-12-03 01:00', lateness: 150 }]);
  // At exactly the grace it still runs.
  assert.equal(decide(s, { runs: { bipe: { lastSlot: '2026-12-02 01:00' } } }, at('2026-12-03', '03:00')).start.slot, '2026-12-03 01:00');
});

test('decide: a run late across midnight still starts inside the grace', () => {
  const s = sched([run({ target: 'headroom', time: '23:30' })]);
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '00:45')).start.slot, '2026-12-02 23:30');
});

test('decide: slots before the first tick are not missed; paused and disabled runs never start', () => {
  const s = sched([run()]);
  assert.deepEqual(decide(s, { since: '2026-12-03 18:00', runs: {} }, at('2026-12-03', '18:00')).missed, []);
  assert.equal(decide(sched([run()], { paused: true }), { runs: {} }, at('2026-12-03', '01:10')).start, null);
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '01:10'), { localPause: true }).start, null);
  assert.equal(decide(sched([run({ enabled: false })]), { runs: {} }, at('2026-12-03', '01:10')).start, null);
});

test('nextSlot: later today, else the next listed day', () => {
  assert.equal(nextSlot(run(), at('2026-12-03', '00:30')), '2026-12-03 01:00');
  assert.equal(nextSlot(run(), at('2026-12-03', '01:00')), '2026-12-04 01:00');
  assert.equal(nextSlot(run({ days: ['mon'] }), at('2026-12-03', '12:00')), '2026-12-07 01:00');
});

test('lock: one holder at a time; a dead holder is cleared', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'cron-')), 'lock');
  assert.equal(acquireLock(dir, { pid: 111, target: 'bipe' }, () => true), true);
  assert.equal(acquireLock(dir, { pid: 222, target: 'headroom' }, () => true), false);
  assert.equal(lockHolder(dir, () => true).target, 'bipe');
  assert.equal(lockHolder(dir, () => false), null);
  assert.equal(acquireLock(dir, { pid: 222, target: 'headroom' }, (pid) => pid !== 111), true);
  releaseLock(dir, 111);
  assert.ok(existsSync(dir), 'only the owner releases');
  releaseLock(dir, 222);
  assert.ok(!existsSync(dir));
});

test('lock: a fresh lock folder without owner.json is held (another tick is writing it)', () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'cron-')), 'lock');
  mkdirSync(dir);
  assert.equal(acquireLock(dir, { pid: 1 }, () => true), false);
  writeFileSync(join(dir, 'owner.json'), '{');
  assert.equal(acquireLock(dir, { pid: 1 }, () => true), false);
});

test('outcome: exit code and the stream-json result line', () => {
  const ok = '{"type":"assistant"}\n{"type":"result","subtype":"success","is_error":false,"num_turns":40,"total_cost_usd":3.5}\n';
  assert.deepEqual(outcome({ code: 0, tail: ok }), { outcome: 'ok', detail: '40 turns, $3.50' });
  assert.equal(outcome({ code: 1, tail: '' }).outcome, 'failed');
  assert.equal(outcome({ code: 0, tail: '{"type":"result","subtype":"error_max_turns","is_error":true}' }).detail, 'result error_max_turns');
  assert.equal(outcome({ code: 0, tail: 'partial' }).detail, 'exit 0 but no result line');
  assert.equal(outcome({ code: null, signal: 'SIGTERM', timedOut: true, tail: '' }).outcome, 'timeout');
});

test('prompt, claude arguments and plist', () => {
  assert.match(prompt('bipe'), /factory-day.*target `bipe`.*never use AskUserQuestion/s);
  assert.doesNotMatch(prompt('bipe'), /Failed or skipped/);
  assert.match(prompt('bipe', [{ target: 'headroom', kind: 'missed', detail: 'x', slot: '2026-12-02 21:00' }]), /- headroom: missed \(x\), slot 2026-12-02 21:00/);
  const a = claudeArgs(run({ model: 'sonnet' }), 'hi');
  assert.deepEqual(a.slice(0, 6), ['-p', 'hi', '--model', 'sonnet', '--permission-mode', 'auto']);
  assert.ok(!a.includes('bypassPermissions') && !a.includes('--dangerously-skip-permissions'));
  const p = plist({ node: '/n', script: '/s', path: '/p', logFile: '/l' });
  assert.match(p, /<string>work\.mz\.factory-cron<\/string>/);
  assert.match(p, /<key>StartInterval<\/key><integer>900<\/integer>/);
});

test('statusRows: next due only for enabled runs when not paused', () => {
  const s = sched([run(), run({ target: 'starlings', time: '06:00', enabled: false })]);
  const rows = statusRows(s, { runs: { bipe: { lastStart: '2026-12-03T00:00:05Z', lastOutcome: 'ok', lastDetail: '9 turns' } } }, at('2026-12-03', '12:00'));
  assert.equal(rows[0].next, '2026-12-04 01:00');
  assert.equal(rows[0].outcome, 'ok (9 turns)');
  assert.equal(rows[1].next, '-');
});
