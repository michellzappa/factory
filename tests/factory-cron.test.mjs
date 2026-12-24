import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  acquireLock, cronLine, decide, dryRun, findBin, harnessArgs, loadHarnesses, loadSchedule, localParts, lockHolder, machine, nextSlot, outcome, overlaps,
  pausedFor, plist, prompt, releaseLock, runsOn, startedSlots, statusRows, targetNames, validate,
} from '../tools/factory-cron.mjs';

const ALL = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const run = (o) => ({ target: 'bipe', time: '01:00', days: ALL, budgetHours: 3, budgetTokens: 40000000, harness: 'claude', cwd: '~/Dev/Bipe', enabled: true, ...o });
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
  assert.match(validate(sched([run({ harness: 'gpt' })]), TARGETS)[0], /harness must be one of/);
  assert.match(validate(sched([run({ tier: 'huge' })]), TARGETS)[0], /tier/);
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
  const login = '{"type":"result","subtype":"success","is_error":true,"result":"Failed to authenticate: OAuth session expired and could not be refreshed"}';
  assert.equal(outcome({ code: 1, tail: login }).detail, 'exit 1, Failed to authenticate: OAuth session expired and could not be refreshed');
  assert.equal(outcome({ code: 0, tail: 'partial' }).detail, 'exit 0 but no result line');
  assert.equal(outcome({ code: null, signal: 'SIGTERM', timedOut: true, tail: '' }).outcome, 'timeout');
});

test('prompt, claude arguments and plist', () => {
  assert.match(prompt('bipe'), /target `bipe`.*RUN\.md.*never ask a question/s);
  assert.doesNotMatch(prompt('bipe'), /AskUserQuestion|factory-day/);
  assert.doesNotMatch(prompt('bipe'), /Failed or skipped/);
  assert.match(prompt('bipe', [{ target: 'headroom', kind: 'missed', detail: 'x', slot: '2026-12-02 21:00' }]), /- headroom: missed \(x\), slot 2026-12-02 21:00/);
  const a = harnessArgs(run(), loadHarnesses(), 'hi');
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

test('harnesses.json: every harness has three tiers, a {prompt} and a {model} slot', () => {
  const h = loadHarnesses();
  for (const [name, x] of Object.entries(h)) {
    if (name.startsWith('_')) continue;
    assert.deepEqual(Object.keys(x.tiers).sort(), ['deep', 'small', 'standard'], name);
    assert.ok(x.args.includes('{prompt}') && x.args.some((a) => a.includes('{model}')), name);
    assert.equal(typeof x.verified, 'boolean', name);
    assert.ok(Array.isArray(x.bin) && x.bin.length, name);
  }
  assert.equal(h.claude.verified, true);
  assert.equal(h.pi.verified, true);
});

test('harness args: pi tiers and the prompt after --', () => {
  const h = loadHarnesses();
  const a = harnessArgs(run({ harness: 'pi', tier: 'deep' }), h, 'go');
  assert.deepEqual(a, ['-p', '--no-session', '--no-approve', '--mode', 'json', '--model', 'minimax/MiniMax-M4:high', '--', 'go']);
  assert.equal(harnessArgs(run({ harness: 'pi' }), h, 'go')[6], 'minimax/MiniMax-M4');
});

test('validate: a private target never runs on a non-Anthropic harness; an unverified harness never runs', () => {
  const h = loadHarnesses();
  assert.match(validate(sched([run({ harness: 'pi' })]), TARGETS, h, () => false)[0], /public: true/);
  assert.deepEqual(validate(sched([run({ harness: 'pi' })]), TARGETS, h, () => true), []);
  assert.match(validate(sched([run({ harness: 'pi', allowPrivate: true })]), TARGETS, h, () => false).join(), /allowPrivate is removed/);
  assert.match(validate(sched([run({ budgetTokens: 0 })]), TARGETS, h, () => true)[0], /budgetTokens/);
  assert.deepEqual(validate(sched([run({ harness: 'pi', enabled: false })]), TARGETS, h, () => false), []);
  assert.match(validate(sched([run({ harness: 'codex', enabled: true })]), TARGETS, h, () => true)[0], /not verified/);
});

test('dryRun: one header and one command per run and harness; nothing runs', () => {
  const h = loadHarnesses();
  const lines = dryRun(sched([run(), run({ target: 'headroom', time: '21:00' })]), h, { harness: 'all', exists: () => true, isPublic: (t) => t === 'headroom' });
  assert.equal(lines.length, 2 * 2 * Object.keys(h).filter((k) => !k.startsWith('_')).length);
  assert.ok(lines.some((l) => /^bipe \[pi, tier standard = minimax\/MiniMax-M4\].*private target, minimax not allowed/.test(l)));
  assert.ok(lines.some((l) => /^headroom \[pi.*\((alternative), host default, enabled, verified\)$/.test(l)));
  assert.ok(lines.some((l) => l.startsWith('  cd ~/Dev/Bipe && ') && l.includes("--model sonnet")));
  assert.ok(lines.some((l) => /codex.*NOT verified/.test(l)));
});

test('findBin: a path entry that exists, else the PATH, else not found', () => {
  assert.deepEqual(findBin({ bin: ['/x/pi', 'pi'] }, (p) => p === '/x/pi'), { path: '/x/pi', found: true });
  assert.equal(findBin({ bin: ['/x/pi'] }, () => false).found, false);
});

test('outcome: pi json ends with agent_settled', () => {
  const ok = '{"type":"message_end","message":{"role":"assistant","stopReason":"stop"}}\n{"type":"agent_settled","aborted":false}\n';
  assert.deepEqual(outcome({ code: 0, tail: ok }, 'pi-json'), { outcome: 'ok', detail: 'stop stop' });
  assert.equal(outcome({ code: 0, tail: '{"type":"agent_settled","aborted":true}' }, 'pi-json').detail, 'aborted');
  assert.equal(outcome({ code: 0, tail: '{"type":"message_end","message":{"role":"assistant","stopReason":"error","errorMessage":"429"}}\n{"type":"agent_settled","aborted":false}' }, 'pi-json').outcome, 'failed');
  assert.equal(outcome({ code: 0, tail: '' }, 'pi-json').detail, 'exit 0 but no agent_settled line');
  assert.equal(outcome({ code: 0, tail: '' }, 'exit-code').outcome, 'ok');
});

test('job runs: a second run of a target with a job, its own id, state key and prompt', () => {
  const job = run({ job: 'research-loop', time: '09:00', budgetHours: 2, cwd: '~/Dev/.factory/envisioning-core' });
  assert.deepEqual(validate(sched([run(), job]), TARGETS), []);
  assert.match(validate(sched([run(), job, { ...job, time: '13:00' }]), TARGETS)[0], /listed twice/);
  assert.match(validate(sched([run({ job: 'nope' })]), TARGETS)[0], /job must be one of research-loop/);
  assert.match(overlaps(sched([run(), { ...job, time: '02:00' }]))[0], /^bipe 01:00 .* overlaps bipe:research-loop 02:00/);
  const now = at('2026-12-03', '09:10');
  assert.equal(decide(sched([job]), { runs: { bipe: { lastSlot: '2026-12-03 09:00' } } }, now).start.slot, '2026-12-03 09:00');
  assert.equal(decide(sched([job]), { runs: { 'bipe:research-loop': { lastSlot: '2026-12-03 09:00' } } }, now).start, null);
  assert.equal(statusRows(sched([job]), {}, now)[0].target, 'bipe:research-loop');
  const p = prompt('envisioning', [], 'claude', 'research-loop');
  assert.match(p, /job `research-loop`.*docs\/research-loop\/LOOP\.md.*"The nightly run".*never ask a question/s);
  assert.doesNotMatch(p, /RUN\.md/);
});

test('findBin skips the cmux shim folder (factory#179)', () => {
  const old = process.env.PATH;
  process.env.PATH = '/Users/x/.cmuxterm/cmux-cli-shims:/opt/bin';
  try {
    const seen = (p) => p === '/Users/x/.cmuxterm/cmux-cli-shims/pi' || p === '/opt/bin/pi';
    assert.equal(findBin({ name: 'zz', bin: ['pi'] }, seen).path, '/opt/bin/pi');
    assert.equal(findBin({ name: 'zz', bin: ['pi'] }, (p) => p.includes('cmux')).found, false);
  } finally { process.env.PATH = old; }
});

test('host: a run with host starts only on that machine; a run without host only on the default machine', () => {
  const vm = { name: 'cmux-envisioning', named: true };
  const mini = { name: 'Mini.local', named: false };
  const job = run({ job: 'research-loop', time: '09:00', budgetHours: 2, host: 'cmux-envisioning' });
  assert.equal(runsOn(job, vm), true);
  assert.equal(runsOn(job, mini), false);
  assert.equal(runsOn(run(), mini), true);
  assert.equal(runsOn(run(), vm), false, 'a machine with FACTORY_HOST never starts a run without host');
  assert.deepEqual(machine({ FACTORY_HOST: 'cmux-envisioning' }), vm);
  assert.equal(machine({}).named, false);
  const s = sched([run(), job]);
  const now = at('2026-12-03', '09:10');
  assert.equal(decide(s, { runs: {} }, now, { machine: vm }).start.run.job, 'research-loop');
  assert.equal(decide(s, { runs: {} }, now, { machine: mini }).start, null);
  // A run of another machine is never reported missed here.
  assert.deepEqual(decide(s, { since: '2026-12-03 00:00', runs: {} }, at('2026-12-03', '23:00'), { machine: mini }).missed.map((m) => m.target), ['bipe']);
  assert.deepEqual(decide(s, { since: '2026-12-03 00:00', runs: {} }, at('2026-12-03', '23:00'), { machine: vm }).missed.map((m) => m.target), ['bipe:research-loop']);
  // Two machines never share a window, so runs on different machines may overlap.
  assert.deepEqual(overlaps(sched([run(), { ...job, time: '02:00' }])), []);
  assert.equal(overlaps(sched([run({ host: 'x' }), { ...job, time: '02:00', host: 'x' }])).length, 1);
  assert.match(validate(sched([run({ host: 'bad host' })]), TARGETS)[0], /host must be a machine name/);
  assert.match(validate(sched([run({ host: 3 })]), TARGETS)[0], /host must be a machine name/);
});

test('pauseExcept: the git pause stops every run but the listed ones; the local flag stops all', () => {
  const vm = { name: 'cmux-envisioning', named: true };
  const job = run({ job: 'research-loop', time: '09:00', budgetHours: 2, host: 'cmux-envisioning' });
  const s = sched([run(), job], { paused: true, pauseExcept: ['bipe:research-loop'] });
  assert.equal(pausedFor(s, run()), true);
  assert.equal(pausedFor(s, job), false);
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '09:10'), { machine: vm }).start.run.job, 'research-loop');
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '01:10')).start, null, 'the default machine starts nothing');
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '01:10')).paused, true);
  assert.equal(decide(s, { runs: {} }, at('2026-12-03', '09:10'), { machine: vm, localPause: true }).start, null);
  // pauseExcept means nothing while paused is false.
  assert.equal(pausedFor(sched([run()], { pauseExcept: [] }), run()), false);
  const rows = statusRows(s, {}, at('2026-12-03', '08:00'));
  assert.deepEqual(rows.map((r) => [r.target, r.host, r.next]), [['bipe', 'default', '-'], ['bipe:research-loop', 'cmux-envisioning', '2026-12-03 09:00']]);
  assert.deepEqual(validate(s, TARGETS), []);
  assert.match(validate(sched([run()], { pauseExcept: ['nope'] }), TARGETS)[0], /pauseExcept: no run nope/);
  assert.match(validate(sched([run()], { pauseExcept: 'bipe' }), TARGETS)[0], /pauseExcept must be a list/);
});

test('ops/schedule.json: while paused, only the research loop may start, and only on its VM', () => {
  const s = loadSchedule();
  const live = s.runs.filter((r) => r.enabled && !pausedFor(s, r));
  if (s.paused) assert.deepEqual(live.map((r) => `${r.target}${r.job ? `:${r.job}` : ''}@${r.host ?? 'default'}`), ['envisioning:research-loop@cmux-envisioning']);
});

test('cronLine: every 15 minutes, PATH, FACTORY_HOST, own sign-in; refuses a machine without a name', () => {
  const l = cronLine({ node: '/n/node', script: '/f/tools/factory-cron.mjs', path: '/a:/b', host: 'cmux-envisioning', logFile: '/h/cron.log' });
  assert.equal(l, '*/15 * * * * PATH=/a:/b FACTORY_HOST=cmux-envisioning CMUX_CLAUDE_AUTH=own CMUX_CODEX_AUTH=own /n/node /f/tools/factory-cron.mjs >> /h/cron.log 2>&1 # work.mz.factory-cron');
  assert.doesNotMatch(l, /%/, 'cron reads % as a newline');
  assert.throws(() => cronLine({ node: '/n', script: '/s', path: '/p', host: undefined, logFile: '/l' }), /FACTORY_HOST/);
});

test('intake job: target all, several times a day, no lock, outside the overlap check', () => {
  const intake = run({ target: 'all', job: 'intake', time: ['03:00', '09:00', '15:00', '21:00'], budgetHours: 1, cwd: '~/Dev/factory' });
  assert.deepEqual(validate(sched([run(), intake]), TARGETS), []);
  assert.match(validate(sched([{ ...intake, target: 'bipe' }]), TARGETS)[0], /job intake works on every target: target must be all/);
  assert.match(validate(sched([run({ target: 'all' })]), TARGETS)[0], /target must be one of/);
  assert.match(validate(sched([{ ...intake, time: ['03:00', '03:00'] }]), TARGETS)[0], /list of HH:MM without repeats/);
  assert.match(validate(sched([{ ...intake, time: [] }]), TARGETS)[0], /HH:MM/);
  // bipe 01:00 + 3 h would overlap 03:00, but intake takes no lock.
  assert.deepEqual(overlaps(sched([run(), intake])), []);
  // A list of times on a run that takes the lock still counts every time.
  assert.equal(overlaps(sched([run({ time: ['01:00', '13:00'] }), run({ target: 'septena', time: '14:00' })])).length, 1);
  assert.deepEqual(startedSlots(intake, at('2026-12-03', '09:10')).map((s) => s.key), ['2026-12-02 03:00', '2026-12-02 09:00', '2026-12-02 15:00', '2026-12-02 21:00', '2026-12-03 03:00', '2026-12-03 09:00']);
  const d = decide(sched([intake]), { since: '2026-12-01 00:00', runs: { 'all:intake': { lastSlot: '2026-12-03 03:00' } } }, at('2026-12-03', '09:10'));
  assert.equal(d.start.slot, '2026-12-03 09:00');
  assert.deepEqual(d.missed, []);
  assert.equal(nextSlot(intake, at('2026-12-03', '09:10')), '2026-12-03 15:00');
  assert.equal(nextSlot(intake, at('2026-12-03', '21:10')), '2026-12-04 03:00');
  assert.equal(statusRows(sched([intake]), {}, at('2026-12-03', '09:10'))[0].time, '03:00,09:00,15:00,21:00');
  assert.match(prompt('all', [], 'claude', 'intake'), /job `intake`, target `all`.*INTAKE\.md.*"The intake run"/s);
});

test('decide: a run new to the machine reports no missed slots from before it was first seen', () => {
  const intake = run({ target: 'all', job: 'intake', time: ['03:00', '09:00', '15:00'], budgetHours: 1, cwd: '~/Dev/factory' });
  const state = { since: '2026-12-01 00:00', runs: { 'all:intake': { firstSeen: '2026-12-03 15:05' } } };
  const d = decide(sched([intake]), state, at('2026-12-03', '15:05'));
  assert.deepEqual(d.missed, []);
  assert.equal(d.start, null);
  assert.equal(decide(sched([intake]), state, at('2026-12-04', '03:10')).start.slot, '2026-12-04 03:00');
});

test('plist: a one-shot start agent has its own label, the --run arguments and no interval', () => {
  const p = plist({ node: '/n', script: '/s.mjs', path: '/bin', logFile: '/l', label: 'work.mz.factory-cron.start', extraArgs: ['--run', 'cargo'], interval: null });
  assert.match(p, /<string>work\.mz\.factory-cron\.start<\/string>/);
  assert.match(p, /<string>\/s\.mjs<\/string><string>--run<\/string><string>cargo<\/string>/);
  assert.doesNotMatch(p, /StartInterval/);
  assert.match(p, /--start cargo/);
  assert.match(plist({ node: '/n', script: '/s.mjs', path: '/bin', logFile: '/l' }), /<integer>900<\/integer>/);
});

test('a run is stopped at its spend cap', () => {
  const h = loadHarnesses();
  const a = harnessArgs(run(), h, 'hi', 30);
  assert.deepEqual(a.slice(a.indexOf('--max-budget-usd'), a.indexOf('--max-budget-usd') + 2), ['--max-budget-usd', '30']);
  assert.ok(!harnessArgs(run({ harness: 'pi' }), h, 'hi', 30).includes('--max-budget-usd'));
  assert.match(prompt('bipe', [], 'claude', null, 30), /reaches \$30/);
  assert.match(prompt('envisioning', [], 'claude', 'research-loop', 30), /reaches \$30/);
  const tail = '{"type":"result","subtype":"error_max_budget_usd","is_error":true}\n{"type":"result","subtype":"success"}';
  assert.equal(outcome({ code: 1, tail }).detail, 'spend cap reached');
  assert.ok(loadSchedule().maxUsd > 0);
});

test('gm job: weekly per target, no lock, outside the overlap check', () => {
  const gm = run({ target: 'septena', job: 'gm', time: '07:30', days: ['mon'], budgetHours: 1, budgetTokens: 10000000, tier: 'deep', cwd: '~/Dev/factory' });
  assert.deepEqual(validate(sched([run({ target: 'septena', time: '05:30', budgetHours: 2 }), gm]), TARGETS), []);
  // septena 05:30 + 2h + 1h gap reaches 08:30, but gm takes no build lock.
  assert.deepEqual(overlaps(sched([run({ target: 'septena', time: '05:30', budgetHours: 2 }), gm])), []);
  assert.match(prompt('septena', [], 'claude', 'gm'), /job `gm`, target `septena`.*GM\.md.*"The GM run"/s);
});

test('notBefore: skips slots before the date and resumes automatically on it', () => {
  const r = run({ target: 'bipe', job: 'research-loop', time: '09:00', notBefore: '2026-12-27' });
  assert.deepEqual(validate(sched([r]), TARGETS), []);
  assert.ok(validate(sched([run({ notBefore: 'sunday' })]), TARGETS).some((e) => /notBefore/.test(e)));
  const state = { since: '2026-12-01 00:00', runs: { 'bipe:research-loop': { lastSlot: '2026-12-24 09:00' } } };
  const fri = decide(sched([r]), state, at('2026-12-25', '09:10'));
  assert.equal(fri.start, null);
  assert.deepEqual(fri.missed, []);
  assert.equal(nextSlot(r, at('2026-12-25', '09:10')), '2026-12-27 09:00');
  const sun = decide(sched([r]), state, at('2026-12-27', '09:10'));
  assert.equal(sun.start.slot, '2026-12-27 09:00');
  assert.deepEqual(sun.missed, []);
});
