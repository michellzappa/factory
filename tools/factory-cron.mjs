// The factory scheduler (standards/factory.md §12.20, §13.4). A timer on each
// factory machine calls this file every 15 minutes: a LaunchAgent
// (`work.mz.factory-cron`) on mz-mini, a crontab line on a Linux machine. It
// pulls ~/Dev/factory, reads ops/schedule.json, and starts the run that is
// due on this machine: the run's harness (ops/harnesses.json) headless, with
// a prompt that says "read RUN.md, target X".
//
// Usage: node tools/factory-cron.mjs              one tick: start the due run, if any, and wait for it
//        node tools/factory-cron.mjs --status     each run: schedule, last start, last outcome, next due
//        node tools/factory-cron.mjs --check      validate ops/schedule.json (exit 1 on a problem)
//        node tools/factory-cron.mjs --run <id>   start run <id> now (takes the lock, ignores the clock)
//        node tools/factory-cron.mjs --start <id> start run <id> now, detached, in the login session (use this over ssh)
//        node tools/factory-cron.mjs --dry-run [--harness <h>|all]   print the command of each run; start nothing
//        node tools/factory-cron.mjs --install    macOS: write the LaunchAgent plist and load it;
//                                                 Linux: write the crontab line (needs FACTORY_HOST). Idempotent.
//        node tools/factory-cron.mjs --pause      stop starting runs on this machine (a local flag)
//        node tools/factory-cron.mjs --resume     remove the local flag
//
// Machines. A run with `host` starts only on the machine with that name. A
// run without `host` starts only on the default machine: a machine without
// FACTORY_HOST in its environment (mz-mini). The name of a machine is
// FACTORY_HOST, else os.hostname(). Every other machine sets FACTORY_HOST
// (the --install crontab line does), so it starts only the runs that name it.
// Example: the cmux VM "cmux-envisioning" has the hostname "cmux", like every
// cmux VM; its crontab sets FACTORY_HOST=cmux-envisioning.
//
// Two pause switches: `paused` in ops/schedule.json stops every machine
// through git, except the run ids in the optional `pauseExcept` list; --pause
// writes ~/.factory/cron/paused and stops every run on this machine at once,
// without a dirty checkout that blocks the next pull. `pauseExcept` does not
// pass the local flag.
//
// The lock (~/.factory/cron/lock) allows one factory run at a time on the
// machine. The scheduler never takes the build lock
// (~/Library/Caches/build-lock/heavy.lock): each heavy build inside the run
// takes it, as mz's global rules say. A run that holds it for hours would
// block every other build.
//
// A run is a factory run unless it names a `job` (JOBS below). A job run has
// its own prompt and its id is `<target>:<job>`; the id keys the state, the
// log and --run. `research-loop` reads docs/research-loop/LOOP.md in the
// run's cwd. `intake` reads INTAKE.md in ~/Dev/factory for every target at
// once: its target is `all`. A job with `lock: false` only reads and files
// issues; it never builds, so it does not take the machine lock and does not
// count in the overlap check.
//
// `time` is one HH:MM or a list of them (a job that runs several times a day).
//
// State, logs and alerts stay on the machine, not in this public repo:
//   ~/.factory/cron/state.json        last slot, start, outcome per target; events not yet reported
//   ~/.factory/cron/logs/<date>-<target>.log   the run's stream-json output
//   ~/Dev/factory-reports/scheduler-<date>.md  one line per failed, missed or timed-out run
// The next run that starts gets the unreported events in its prompt and puts
// them first in its morning report (§10). Set FACTORY_CRON_HOME to use another
// state folder (tests do). Node built-ins only.

import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, readSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTarget } from './factory-state.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const LABEL = 'work.mz.factory-cron';
export const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const TIERS = ['small', 'standard', 'deep'];
const WEEK = 7 * 1440;
const RUN_KEYS = new Set(['target', 'job', 'time', 'days', 'budgetHours', 'budgetTokens', 'maxUsd', 'harness', 'tier', 'allowPrivate', 'cwd', 'host', 'enabled', 'notBefore', 'note']);
/** Runs that are not a factory run. Each names the file in the run's cwd that holds its procedure. */
export const JOBS = {
  'research-loop': { procedure: 'docs/research-loop/LOOP.md', section: 'The nightly run' },
  // allow: the commands this job runs without the permission check.
  intake: { procedure: 'INTAKE.md', section: 'The intake run', allTargets: true, lock: false, allow: ['Bash(node tools/read-post.mjs:*)'] },
  gm: { procedure: 'GM.md', section: 'The GM run', lock: false },
};
/** The target name of a job that works on every target. */
export const ALL_TARGETS = 'all';

/** The start times of a run: `time` is one HH:MM or a list. */
export const timesOf = (r) => (Array.isArray(r.time) ? r.time : [r.time]);
/** Whether a run takes the machine lock and counts in the overlap check. */
export const takesLock = (r) => !(r.job && JOBS[r.job]?.lock === false);

/** The id of a run: the target, or `<target>:<job>` for a job run. */
export const runId = (r) => (r.job ? `${r.target}:${r.job}` : r.target);
const TOP_KEYS = new Set(['timezone', 'paused', 'pauseExcept', 'gapMinutes', 'graceMinutes', 'maxUsd', 'runs']);

/** This machine: { name, named }. `named` is true when FACTORY_HOST sets the name. */
export function machine(env = process.env) {
  return env.FACTORY_HOST ? { name: env.FACTORY_HOST, named: true } : { name: hostname(), named: false };
}
/** The default machine (mz-mini): no FACTORY_HOST. */
export const DEFAULT_MACHINE = { name: '', named: false };

/** Whether a run starts on a machine: its `host`, or the default machine for a run without one. */
export const runsOn = (run, m) => (run.host ? run.host === m.name : !m.named);

/** Whether the git pause stops a run: `paused`, unless `pauseExcept` lists the run. */
export const pausedFor = (schedule, run) => schedule.paused === true && !(schedule.pauseExcept ?? []).includes(runId(run));

export const home = () => process.env.FACTORY_CRON_HOME || join(homedir(), '.factory', 'cron');
const expand = (p) => (p.startsWith('~/') ? join(homedir(), p.slice(2)) : p);
const toMin = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const pad = (n) => String(n).padStart(2, '0');
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;

// ---------- schedule ----------

/**
 * The problems of a schedule; [] when it is valid. `targets` lists the names
 * in targets/. `harnesses` is ops/harnesses.json. `isPublic(target)` says
 * whether every repo of the target is public.
 */
export function validate(s, targets, harnesses = loadHarnesses(), isPublic = () => false) {
  const p = [];
  if (typeof s !== 'object' || s === null || Array.isArray(s)) return ['schedule is not a JSON object'];
  for (const k of Object.keys(s)) if (!TOP_KEYS.has(k)) p.push(`unknown field ${k}`);
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: s.timezone });
  } catch {
    p.push('timezone must be an IANA zone');
  }
  if (typeof s.timezone !== 'string') p.push('timezone must be an IANA zone');
  if (typeof s.paused !== 'boolean') p.push('paused must be true or false');
  const except = s.pauseExcept;
  if (except != null && (!Array.isArray(except) || except.some((x) => typeof x !== 'string') || new Set(except).size !== except.length))
    p.push('pauseExcept must be a list of run ids without repeats');
  for (const k of ['gapMinutes', 'graceMinutes']) if (!Number.isInteger(s[k]) || s[k] < 0) p.push(`${k} must be a whole number >= 0`);
  if (s.maxUsd != null && !(typeof s.maxUsd === 'number' && s.maxUsd > 0)) p.push('maxUsd must be a number > 0 (the spend cap of one run)');
  if (!Array.isArray(s.runs) || s.runs.length === 0) return [...p, 'runs must be a list'];
  const seen = new Set();
  for (const [i, r] of s.runs.entries()) {
    const at = `runs[${i}]${r?.target ? ` (${runId(r)})` : ''}`;
    if (typeof r !== 'object' || r === null) { p.push(`${at}: not an object`); continue; }
    for (const k of Object.keys(r)) if (!RUN_KEYS.has(k)) p.push(`${at}: unknown field ${k}`);
    const allJob = r.job != null && JOBS[r.job]?.allTargets === true;
    if (allJob ? r.target !== ALL_TARGETS : !targets.includes(r.target))
      p.push(allJob ? `${at}: job ${r.job} works on every target: target must be ${ALL_TARGETS}` : `${at}: target must be one of ${targets.join(', ')} (targets/<name>.md)`);
    if (r.job != null && !Object.hasOwn(JOBS, r.job)) p.push(`${at}: job must be one of ${Object.keys(JOBS).join(', ')}`);
    if (seen.has(runId(r))) p.push(`${at}: target listed twice`);
    seen.add(runId(r));
    const times = timesOf(r);
    if (times.length === 0 || times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t ?? '')) || new Set(times).size !== times.length)
      p.push(`${at}: time must be HH:MM, or a list of HH:MM without repeats`);
    if (!Array.isArray(r.days) || r.days.length === 0 || r.days.some((d) => !DAYS.includes(d)) || new Set(r.days).size !== r.days.length)
      p.push(`${at}: days must be a list of ${DAYS.join(', ')} without repeats`);
    if (typeof r.budgetHours !== 'number' || !(r.budgetHours > 0) || r.budgetHours > 12) p.push(`${at}: budgetHours must be > 0 and <= 12`);
    if (!Number.isInteger(r.budgetTokens) || r.budgetTokens <= 0) p.push(`${at}: budgetTokens must be a whole number > 0 (the token total of the run)`);
    if (r.maxUsd != null && !(typeof r.maxUsd === 'number' && r.maxUsd > 0)) p.push(`${at}: maxUsd must be a number > 0`);
    const h = harnesses[r.harness];
    if (!h || r.harness.startsWith('_')) p.push(`${at}: harness must be one of ${harnessNames(harnesses).join(', ')} (ops/harnesses.json)`);
    if (r.tier != null && !TIERS.includes(r.tier)) p.push(`${at}: tier must be one of ${TIERS.join(', ')}`);
    if (r.allowPrivate != null) p.push(`${at}: allowPrivate is removed (factory#127); a private target runs only on a harness with privateCode true`);
    if (h && r.enabled === true) {
      if (!h.verified) p.push(`${at}: harness ${r.harness} is not verified (ops/harnesses.json); an enabled run needs a verified harness`);
      if (h.privateCode === false && !isPublic(r.target))
        p.push(`${at}: harness ${r.harness} sends code to ${h.provider}, and ${r.target} has private repos; only a target with public: true may run on it`);
    }
    if (typeof r.cwd !== 'string' || !/^(~\/|\/)/.test(r.cwd)) p.push(`${at}: cwd must be an absolute or ~/ path`);
    if (r.host != null && (typeof r.host !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(r.host)))
      p.push(`${at}: host must be a machine name (letters, digits, . _ -), the FACTORY_HOST of that machine`);
    if (typeof r.enabled !== 'boolean') p.push(`${at}: enabled must be true or false`);
    if (r.notBefore != null && (typeof r.notBefore !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.notBefore)))
      p.push(`${at}: notBefore must be YYYY-MM-DD`);
    if (r.note != null && typeof r.note !== 'string') p.push(`${at}: note must be text`);
  }
  if (Array.isArray(except)) for (const x of except) if (!seen.has(x)) p.push(`pauseExcept: no run ${x}`);
  if (p.length === 0) p.push(...overlaps(s));
  return p;
}

/** Week-minute windows [start, end) of a run: its budget plus the gap. */
export function windows(run, gapMinutes) {
  const len = Math.round(run.budgetHours * 60) + gapMinutes;
  return run.days.flatMap((d) => timesOf(run).map((t) => {
    const start = DAYS.indexOf(d) * 1440 + toMin(t);
    return [start, start + len];
  }));
}

/** One line per pair of enabled runs on the same machine whose windows overlap (wrapping the week). */
export function overlaps(s) {
  const on = s.runs.filter((r) => r.enabled && takesLock(r));
  const out = [];
  for (let i = 0; i < on.length; i++)
    for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j];
      if ((a.host ?? '') !== (b.host ?? '')) continue;
      const hit = windows(a, s.gapMinutes).some(([a0, a1]) =>
        windows(b, s.gapMinutes).some(([b0, b1]) => [-WEEK, 0, WEEK].some((w) => a0 < b1 + w && b0 + w < a1)));
      if (hit) out.push(`${runId(a)} ${timesOf(a).join(',')} (${a.budgetHours} h + ${s.gapMinutes} min gap) overlaps ${runId(b)} ${timesOf(b).join(',')}`);
    }
  return out;
}

export function loadSchedule(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'ops', 'schedule.json'), 'utf8'));
}

export function targetNames(root = ROOT) {
  return readdirSync(join(root, 'targets')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
}

export function loadHarnesses(root = ROOT) {
  return JSON.parse(readFileSync(join(root, 'ops', 'harnesses.json'), 'utf8'));
}
export const harnessNames = (h) => Object.keys(h).filter((k) => !k.startsWith('_'));

/** Whether every repo of a target is public: `public` in its factory-target block. */
export function targetIsPublic(name, root = ROOT) {
  try {
    return readTarget(readFileSync(join(root, 'targets', `${name}.md`), 'utf8'), name).public === true;
  } catch {
    return false;
  }
}

// ---------- clock ----------

/** The local wall clock in a zone: { date: 'YYYY-MM-DD', dow: 'mon', minutes, key }. */
export function localParts(when, timeZone) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' });
  const o = Object.fromEntries(f.formatToParts(when).map((x) => [x.type, x.value]));
  const date = `${o.year}-${o.month}-${o.day}`;
  const minutes = Number(o.hour) * 60 + Number(o.minute);
  return { date, dow: o.weekday.toLowerCase().slice(0, 3), minutes, key: `${date} ${hhmm(minutes)}` };
}

export function addDays(date, n) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dowOf = (date) => DAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];

/** The slots of a run today and yesterday that have started: { key, lateness } (minutes late). */
export function startedSlots(run, now) {
  const out = [];
  for (const back of [1, 0]) {
    const date = addDays(now.date, -back);
    if (run.notBefore && date < run.notBefore) continue;
    if (!run.days.includes(dowOf(date))) continue;
    for (const t of [...timesOf(run)].sort()) {
      const lateness = now.minutes + back * 1440 - toMin(t);
      if (lateness >= 0) out.push({ key: `${date} ${t}`, lateness });
    }
  }
  return out;
}

/** The next slot of a run after `now`, as 'YYYY-MM-DD HH:MM'. */
export function nextSlot(run, now) {
  const base = run.notBefore && run.notBefore > now.date ? run.notBefore : now.date;
  const sameDay = base === now.date;
  for (let n = 0; n <= 7; n++) {
    const date = addDays(base, n);
    if (!run.days.includes(dowOf(date))) continue;
    const t = [...timesOf(run)].sort().find((x) => !sameDay || n > 0 || toMin(x) > now.minutes);
    if (t) return `${date} ${t}`;
  }
  return null;
}

/**
 * What this tick does. Pure: no clock, no files.
 * Returns { paused, start: { run, slot } | null, missed: [{ target, slot, lateness }] }.
 * Only enabled runs of this machine (`runsOn`) that the git pause does not
 * stop (`pausedFor`) count. The local flag stops every run.
 * A slot is due when it started at most graceMinutes ago and the target has
 * no later slot in state. An older slot is missed. Slots before state.since
 * (the first tick) are neither: the scheduler does not report what ran
 * before it existed.
 */
export function decide(schedule, state, now, { localPause = false, machine: m = DEFAULT_MACHINE } = {}) {
  const live = localPause ? [] : schedule.runs.filter((r) => r.enabled && runsOn(r, m) && !pausedFor(schedule, r));
  const res = { paused: localPause || (schedule.paused === true && live.length === 0), start: null, missed: [] };
  const due = [];
  for (const run of live) {
    const last = state.runs?.[runId(run)]?.lastSlot ?? '';
    const since = state.runs?.[runId(run)]?.firstSeen ?? state.since;
    for (const slot of startedSlots(run, now)) {
      if (slot.key <= last || (since && slot.key < since)) continue;
      if (slot.lateness <= schedule.graceMinutes) due.push({ run, slot: slot.key, lateness: slot.lateness });
      else res.missed.push({ target: runId(run), slot: slot.key, lateness: slot.lateness });
    }
  }
  due.sort((a, b) => b.lateness - a.lateness);
  if (due[0]) res.start = { run: due[0].run, slot: due[0].slot };
  return res;
}

// ---------- lock ----------

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === 'EPERM';
  }
};

/** The holder of the lock, or null. A lock whose process is gone counts as free. */
export function lockHolder(dir, isAlive = alive) {
  try {
    const o = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'));
    return isAlive(o.pid) ? o : null;
  } catch {
    return existsSync(dir) ? { pid: null, what: 'unknown (no owner.json)' } : null;
  }
}

/** Take the lock (an atomic mkdir). Returns true, or false when a live process holds it. */
export function acquireLock(dir, owner, isAlive = alive) {
  for (let i = 0; i < 2; i++) {
    try {
      mkdirSync(dir);
      writeFileSync(join(dir, 'owner.json'), JSON.stringify(owner));
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      let o = null;
      try { o = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8')); } catch { /* half-written */ }
      if (o && isAlive(o.pid)) return false;
      if (!o && Date.now() - statSync(dir).mtimeMs < 60_000) return false;
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return false;
}

export function releaseLock(dir, pid = process.pid) {
  try {
    const o = JSON.parse(readFileSync(join(dir, 'owner.json'), 'utf8'));
    if (o.pid !== pid) return;
  } catch { /* gone */ }
  rmSync(dir, { recursive: true, force: true });
}

// ---------- the run ----------

/** The prompt of a run: the same for every harness, plus unreported events. A job run gets its job's prompt. */
export function prompt(target, events = [], harness = 'claude', job = null, maxUsd = null) {
  const cap = maxUsd ? [`This run stops at once, with no report, when its model use reaches $${maxUsd}. Separate sessions that you start count too (standards/factory.md §10).`] : [];
  if (job) return [jobPrompt(target, job, events, harness), ...cap].join('\n');
  const lines = [
    `Factory run, target \`${target}\`, harness \`${harness}\`. Run \`git -C ~/Dev/factory pull --ff-only\`, then read ~/Dev/factory/RUN.md and do every step in it for target \`${target}\`. RUN.md and the files it names are the rules. Nobody is watching: never ask a question in this session; queue it on the issue as RUN.md says. End with the morning report.`,
    '',
    'tools/factory-cron.mjs started this run (standards/factory.md §13).',
    ...cap,
  ];
  if (events.length) {
    lines.push('The scheduler recorded these problems since the last run. Put each one first in the report, under "Failed or skipped", in one line:');
    for (const e of events) lines.push(`- ${e.target}: ${e.kind} (${e.detail}), slot ${e.slot}`);
  }
  return lines.join('\n');
}

function jobPrompt(target, job, events, harness) {
  const j = JOBS[job];
  const lines = [
    `Scheduled job \`${job}\`, target \`${target}\`, harness \`${harness}\`. Read ${j.procedure} in the working folder and do every step of its section "${j.section}". That file is the rules. Nobody is watching: never ask a question in this session. End with the report that the section names.`,
    '',
    'tools/factory-cron.mjs in ~/Dev/factory started this run (standards/factory.md §13).',
  ];
  if (events.length) {
    lines.push('The scheduler recorded these problems since the last run. Put each one first in the report, in one line:');
    for (const e of events) lines.push(`- ${e.target}: ${e.kind} (${e.detail}), slot ${e.slot}`);
  }
  return lines.join('\n');
}

/** The model id of a run: the harness's model for the run's tier (default standard). */
export function modelOf(run, harnesses) {
  return harnesses[run.harness].tiers[run.tier ?? 'standard'];
}

/** The argument list of a run, from the harness's args template. */
export function harnessArgs(run, harnesses, text, maxUsd = run.maxUsd) {
  const model = modelOf(run, harnesses);
  const h = harnesses[run.harness];
  const args = h.args.map((a) => (a === '{prompt}' ? text : a.replaceAll('{model}', model)));
  const allow = JOBS[run.job]?.allow;
  const capped = h.budgetFlag && maxUsd ? [...args, h.budgetFlag, String(maxUsd)] : args;
  return allow && h.allowFlag ? [...capped, h.allowFlag, ...allow] : capped;
}

/** The binary of a harness on this machine: the first `bin` entry that exists. */
export function findBin(h, exists = existsSync) {
  const env = process.env[`FACTORY_${String(h.name ?? '').toUpperCase()}`];
  if (env) return { path: env, found: exists(env) };
  for (const b of h.bin) {
    if (b.includes('/')) {
      const p = expand(b);
      if (exists(p)) return { path: p, found: true };
      continue;
    }
    for (const dir of (process.env.PATH ?? '').split(':')) {
      // cmux puts shims for agents it knows on the PATH; a shim is not the agent (factory#179).
      if (!dir || /cmux-cli-shims/.test(dir)) continue;
      const p = join(dir, b);
      if (exists(p)) return { path: p, found: true };
    }
    return { path: b, found: false };
  }
  return { path: expand(h.bin[0]), found: false };
}

const shq = (a) => (/^[\w@%+=:,./~-]+$/.test(a) ? a : `'${a.replaceAll("'", "'\\''")}'`);

/** One dry-run line per run and harness: what the scheduler would start, and where. */
export function dryRun(schedule, harnesses, { harness = null, exists = existsSync, isPublic = () => false } = {}) {
  const out = [];
  for (const run of schedule.runs) {
    const names = harness === 'all' ? harnessNames(harnesses) : [harness ?? run.harness];
    for (const name of names) {
      const h = harnesses[name];
      if (!h) { out.push(`${runId(run)} [${name}]: unknown harness`); continue; }
      const r = { ...run, harness: name };
      const bin = findBin({ ...h, name }, exists);
      const flags = [
        name === run.harness ? 'scheduled' : 'alternative',
        `host ${run.host ?? 'default'}`,
        !run.enabled ? 'disabled' : pausedFor(schedule, run) ? 'paused' : 'enabled',
        h.verified ? 'verified' : 'NOT verified',
        bin.found ? '' : 'binary not on this machine',
        h.privateCode === false && !isPublic(run.target) ? `private target, ${h.provider} not allowed` : '',
      ].filter(Boolean).join(', ');
      out.push(`${runId(run)} [${name}, tier ${run.tier ?? 'standard'} = ${modelOf(r, harnesses)}] (${flags})`);
      out.push(`  cd ${run.cwd} && ${[bin.path, ...harnessArgs(r, harnesses, '<prompt>', r.maxUsd ?? schedule.maxUsd)].map(shq).join(' ')}`);
    }
  }
  return out;
}

/** The outcome of a finished run: 'ok', 'failed' or 'timeout', and a detail. `kind` is the harness's output. */
export function outcome({ code, signal, timedOut, tail }, kind = 'claude-stream-json') {
  if (timedOut) return { outcome: 'timeout', detail: `stopped at the hard limit${signal ? ` (${signal})` : ''}` };
  if (kind === 'pi-json') return piOutcome(code, signal, tail);
  if (kind !== 'claude-stream-json') return code === 0 ? { outcome: 'ok', detail: 'exit 0' } : { outcome: 'failed', detail: `exit ${code ?? signal}` };
  let result = null;
  for (const line of String(tail).split('\n').reverse()) {
    if (!line.includes('"type":"result"')) continue;
    try { result = JSON.parse(line); break; } catch { /* cut line */ }
  }
  // A capped run writes several result lines; the last one can say success.
  if (String(tail).includes('"subtype":"error_max_budget_usd"')) return { outcome: 'failed', detail: 'spend cap reached' };
  // An expired login exits 1 with subtype "success": only the result text names the cause.
  const why = result?.is_error && typeof result.result === 'string' ? result.result.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  if (code !== 0) return { outcome: 'failed', detail: `exit ${code ?? signal}${why || result?.subtype ? `, ${why || result.subtype}` : ''}` };
  if (!result) return { outcome: 'failed', detail: 'exit 0 but no result line' };
  if (result.is_error) return { outcome: 'failed', detail: `result ${why || (result.subtype ?? 'error')}` };
  return { outcome: 'ok', detail: `${result.num_turns ?? '?'} turns, $${(result.total_cost_usd ?? 0).toFixed(2)}` };
}

/** pi --mode json: the run ends with agent_settled; the last assistant message_end says how. */
function piOutcome(code, signal, tail) {
  let settled = null;
  let last = null;
  for (const line of String(tail).split('\n').reverse()) {
    if (!settled && line.includes('"type":"agent_settled"')) try { settled = JSON.parse(line); } catch { /* cut line */ }
    if (!last && line.includes('"type":"message_end"') && line.includes('"role":"assistant"')) try { last = JSON.parse(line).message; } catch { /* cut line */ }
    if (settled && last) break;
  }
  if (code !== 0) return { outcome: 'failed', detail: `exit ${code ?? signal}` };
  if (!settled) return { outcome: 'failed', detail: 'exit 0 but no agent_settled line' };
  if (settled.aborted) return { outcome: 'failed', detail: 'aborted' };
  if (last?.stopReason === 'error') return { outcome: 'failed', detail: `stop error${last.errorMessage ? `: ${String(last.errorMessage).slice(0, 80)}` : ''}` };
  return { outcome: 'ok', detail: `stop ${last?.stopReason ?? '?'}` };
}

function readState(dir) {
  try { return JSON.parse(readFileSync(join(dir, 'state.json'), 'utf8')); } catch { return { runs: {}, events: [] }; }
}
function writeState(dir, s) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'state.json.tmp'), JSON.stringify(s, null, 2));
  renameSync(join(dir, 'state.json.tmp'), join(dir, 'state.json'));
}
const log = (m) => console.log(`${new Date().toISOString()} ${m}`);

function alert(e) {
  const dir = join(homedir(), 'Dev', 'factory-reports');
  mkdirSync(dir, { recursive: true });
  const day = e.slot.slice(0, 10);
  appendFileSync(join(dir, `scheduler-${day}.md`), `- ${e.at} ${e.target}: ${e.kind} (${e.detail}), slot ${e.slot}\n`);
}

function record(state, target, patch) {
  state.runs ??= {};
  state.runs[target] = { ...state.runs[target], ...patch };
}
function event(state, e) {
  const full = { at: new Date().toISOString(), ...e };
  (state.events ??= []).push(full);
  alert(full);
  log(`${e.target}: ${e.kind} (${e.detail}) slot ${e.slot}`);
}

function tail(file, bytes = 65536) {
  try {
    const size = statSync(file).size;
    const fd = openSync(file, 'r');
    const buf = Buffer.alloc(Math.min(bytes, size));
    readSync(fd, buf, 0, buf.length, size - buf.length);
    closeSync(fd);
    return buf.toString('utf8');
  } catch { return ''; }
}

async function startRun(dir, state, schedule, run, slot, harnesses) {
  const now = localParts(new Date(), schedule.timezone);
  mkdirSync(join(dir, 'logs'), { recursive: true });
  const id = runId(run);
  const logFile = join(dir, 'logs', `${now.date}-${id.replace(':', '-')}.log`);
  const events = state.events ?? [];
  const h = harnesses[run.harness];
  const maxUsd = h.budgetFlag ? run.maxUsd ?? schedule.maxUsd : null;
  const text = prompt(run.target, events, run.harness, run.job ?? null, maxUsd);
  const bin = findBin({ ...h, name: run.harness });
  const cwd = expand(run.cwd);
  if (!existsSync(cwd)) {
    record(state, id, { lastSlot: slot.endsWith(' manual') ? state.runs?.[id]?.lastSlot : slot, lastStart: new Date().toISOString(), lastOutcome: 'failed', lastDetail: `no folder ${run.cwd}` });
    event(state, { target: id, kind: 'failed', detail: `no folder ${run.cwd}`, slot });
    return writeState(dir, state);
  }
  // A manual run (--run) does not use up the target's scheduled slot.
  const lastSlot = slot.endsWith(' manual') ? state.runs?.[id]?.lastSlot : slot;
  record(state, id, { lastSlot, lastStart: new Date().toISOString(), lastOutcome: 'running', lastDetail: '', log: logFile });
  state.events = [];
  writeState(dir, state);
  log(`${id}: start slot ${slot}, harness ${run.harness}, model ${modelOf(run, harnesses)}, log ${logFile}`);

  const fd = openSync(logFile, 'a');
  const limitMs = (run.budgetHours * 60 + schedule.gapMinutes) * 60_000;
  const child = spawn(bin.path, harnessArgs(run, harnesses, text, maxUsd), { cwd, stdio: ['ignore', fd, fd], env: process.env });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    child.kill('SIGTERM');
    setTimeout(() => child.kill('SIGKILL'), 60_000).unref();
  }, limitMs);
  const { code, signal } = await new Promise((res) => {
    child.on('exit', (code, signal) => res({ code, signal }));
    child.on('error', (err) => res({ code: 127, signal: err.code }));
  });
  clearTimeout(timer);
  closeSync(fd);
  const o = outcome({ code, signal, timedOut, tail: tail(logFile) }, h.output);
  const after = readState(dir);
  record(after, id, { lastEnd: new Date().toISOString(), lastOutcome: o.outcome, lastDetail: o.detail });
  if (o.outcome !== 'ok') event(after, { target: id, kind: o.outcome, detail: o.detail, slot });
  writeState(dir, after);
  log(`${id}: ${o.outcome} (${o.detail})`);
}

function pull() {
  const r = spawnSync('git', ['-C', ROOT, 'pull', '--ff-only', '-q'], { encoding: 'utf8', timeout: 120_000 });
  if (r.status !== 0) log(`git pull --ff-only failed, using the schedule on disk: ${(r.stderr || r.error?.message || '').trim().split('\n')[0]}`);
}

function checkedSchedule() {
  const s = loadSchedule();
  const p = validate(s, targetNames(), loadHarnesses(), (t) => targetIsPublic(t));
  if (p.length) throw new Error(`ops/schedule.json is invalid:\n- ${p.join('\n- ')}`);
  return s;
}

async function tick(manualTarget) {
  const dir = home();
  mkdirSync(dir, { recursive: true });
  if (!manualTarget) pull();
  const schedule = checkedSchedule();
  const now = localParts(new Date(), schedule.timezone);
  const state = readState(dir);
  state.since ??= now.key;
  // A run new to this machine has no slots before now: none is missed.
  for (const r of schedule.runs) if (!state.runs?.[runId(r)]) record(state, runId(r), { firstSeen: now.key });
  const lockDir = join(dir, 'lock');

  let start;
  if (manualTarget) {
    const run = schedule.runs.find((r) => runId(r) === manualTarget);
    if (!run) throw new Error(`no run ${manualTarget} in ops/schedule.json (an id is the target, or <target>:<job>)`);
    start = { run, slot: `${now.key} manual` };
  } else {
    const d = decide(schedule, state, now, { localPause: existsSync(join(dir, 'paused')), machine: machine() });
    for (const m of d.missed) {
      record(state, m.target, { lastSlot: m.slot, lastOutcome: 'missed', lastDetail: `${m.lateness} min late` });
      event(state, { target: m.target, kind: 'missed', detail: `the machine was off or busy; ${m.lateness} min late, grace is ${schedule.graceMinutes}`, slot: m.slot });
    }
    writeState(dir, state);
    if (d.paused || !d.start) return;
    start = d.start;
  }
  if (!takesLock(start.run)) return startRun(dir, readState(dir), schedule, start.run, start.slot, loadHarnesses());
  const owner = { pid: process.pid, target: runId(start.run), slot: start.slot, startedAt: new Date().toISOString() };
  if (!acquireLock(lockDir, owner)) {
    const h = lockHolder(lockDir);
    log(`${runId(start.run)}: due, but the lock is held by ${h?.target ?? h?.what} (pid ${h?.pid}); next tick tries again`);
    if (manualTarget) process.exitCode = 1;
    return;
  }
  try {
    await startRun(dir, readState(dir), schedule, start.run, start.slot, loadHarnesses());
  } finally {
    releaseLock(lockDir);
  }
}

// ---------- status, install, pause ----------

export function statusRows(schedule, state, now) {
  return schedule.runs.map((r) => {
    const s = state.runs?.[runId(r)] ?? {};
    return {
      target: runId(r),
      host: r.host ?? 'default',
      on: r.enabled ? 'on' : 'off',
      time: timesOf(r).join(','),
      days: r.days.length === 7 ? 'daily' : r.days.join(','),
      budget: `${r.budgetHours}h`,
      harness: `${r.harness}/${r.tier ?? 'standard'}`,
      lastStart: s.lastStart ? s.lastStart.slice(0, 16).replace('T', ' ') + 'Z' : '-',
      outcome: s.lastOutcome ? `${s.lastOutcome}${s.lastDetail ? ` (${s.lastDetail})` : ''}` : '-',
      next: r.enabled && !pausedFor(schedule, r) ? nextSlot(r, now) ?? '-' : '-',
    };
  });
}

function status() {
  const dir = home();
  const schedule = loadSchedule();
  const problems = validate(schedule, targetNames(), loadHarnesses(), (t) => targetIsPublic(t));
  const now = localParts(new Date(), schedule.timezone);
  const state = readState(dir);
  const localPause = existsSync(join(dir, 'paused'));
  const m = machine();
  const except = schedule.pauseExcept?.length ? ` except ${schedule.pauseExcept.join(', ')}` : '';
  console.log(`now ${now.key} ${schedule.timezone}; schedule ${schedule.paused ? `PAUSED in git${except}` : 'active'}; this machine ${localPause ? 'PAUSED (--resume)' : 'active'}`);
  const mine = schedule.runs.filter((r) => runsOn(r, m)).map(runId);
  console.log(`this machine: ${m.named ? `${m.name} (FACTORY_HOST)` : `${m.name} (hostname; default machine, no FACTORY_HOST)`}; its runs: ${mine.join(', ') || 'none'}`);
  if (problems.length) console.log(`schedule INVALID: ${problems.join('; ')}`);
  const h = lockHolder(join(dir, 'lock'));
  console.log(h ? `running: ${h.target ?? h.what} slot ${h.slot ?? '?'} pid ${h.pid} since ${h.startedAt ?? '?'}` : 'running: none');
  if (process.platform === 'linux') {
    const tab = spawnSync('crontab', ['-l'], { encoding: 'utf8' });
    const line = (tab.stdout ?? '').split('\n').find((l) => l.includes(`# ${LABEL}`));
    console.log(`crontab ${LABEL}: ${line ? 'installed' : 'NOT installed (FACTORY_HOST=<name> --install)'}`);
  } else {
    const loaded = spawnSync('launchctl', ['print', `gui/${process.getuid?.()}/${LABEL}`], { encoding: 'utf8' }).status === 0;
    console.log(`launchd ${LABEL}: ${loaded ? 'loaded' : 'NOT loaded (--install)'}`);
  }
  const rows = statusRows(schedule, state, now);
  const cols = ['target', 'host', 'on', 'time', 'days', 'budget', 'harness', 'lastStart', 'outcome', 'next'];
  const w = cols.map((c) => Math.max(c.length, ...rows.map((r) => String(r[c]).length)));
  console.log(cols.map((c, i) => c.padEnd(w[i])).join('  '));
  for (const r of rows) console.log(cols.map((c, i) => String(r[c]).padEnd(w[i])).join('  '));
  for (const r of schedule.runs) if (r.note) console.log(`note ${runId(r)}: ${r.note}`);
  if (state.events?.length) console.log(`events waiting for the next report: ${state.events.length}`);
}

export function plist({ node, script, path, logFile, label = LABEL, extraArgs = [], interval = 900 }) {
  const by = interval ? '--install' : `--start ${extraArgs.at(-1) ?? ''}`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<!-- The factory scheduler. Written by: node ~/Dev/factory/tools/factory-cron.mjs ${by}
     Schedule: ~/Dev/factory/ops/schedule.json. Rules: standards/factory.md §13. -->
<plist version="1.0"><dict>
  <key>Label</key><string>${label}</string>
  <key>ProgramArguments</key><array>
    <string>${node}</string><string>${script}</string>${extraArgs.map((a) => `<string>${a}</string>`).join('')}
  </array>
  <key>EnvironmentVariables</key><dict>
    <key>PATH</key><string>${path}</string>
  </dict>
${interval ? `  <key>StartInterval</key><integer>${interval}</integer>
` : ''}  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${logFile}</string>
  <key>StandardErrorPath</key><string>${logFile}</string>
</dict></plist>
`;
}

/**
 * The crontab line of a Linux factory machine: every 15 minutes, with the
 * PATH and FACTORY_HOST that cron does not give. CMUX_CLAUDE_AUTH and
 * CMUX_CODEX_AUTH pin a cmux VM to the user's own sign-in: the cmux "team"
 * mode sends model calls through its CodeRouter gateway. Other machines
 * ignore them. The trailing comment marks the line for --install and --status.
 */
export function cronLine({ node, script, path, host, logFile }) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(host ?? '')) throw new Error('a Linux factory machine needs FACTORY_HOST=<name> (the `host` of its runs)');
  const env = [`PATH=${path}`, `FACTORY_HOST=${host}`, 'CMUX_CLAUDE_AUTH=own', 'CMUX_CODEX_AUTH=own'];
  return `*/15 * * * * ${env.join(' ')} ${node} ${script} >> ${logFile} 2>&1 # ${LABEL}`;
}

function installCron() {
  const dir = home();
  mkdirSync(join(dir, 'logs'), { recursive: true });
  const h = homedir();
  const line = cronLine({
    node: process.execPath,
    script: join(ROOT, 'tools', 'factory-cron.mjs'),
    path: `${h}/.local/bin:${dirname(process.execPath)}:/usr/local/bin:/usr/bin:/bin`,
    host: process.env.FACTORY_HOST,
    logFile: join(dir, 'cron.log'),
  });
  const old = spawnSync('crontab', ['-l'], { encoding: 'utf8' });
  if (old.error) throw new Error(`no crontab command (${old.error.code}); install cron first (Debian: sudo apt-get install -y cron)`);
  const keep = (old.status === 0 ? old.stdout : '').split('\n').filter((l) => l && !l.includes(`# ${LABEL}`));
  if ((old.stdout ?? '').split('\n').includes(line)) return console.log(`${LABEL}: crontab line already installed`);
  const r = spawnSync('crontab', ['-'], { input: [...keep, line, ''].join('\n'), encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`crontab failed: ${(r.stderr ?? '').trim()}`);
  console.log(`${LABEL}: crontab line written (every 15 minutes):\n${line}`);
}

function install() {
  if (process.platform === 'linux') return installCron();
  const dir = home();
  mkdirSync(join(dir, 'logs'), { recursive: true });
  const file = join(homedir(), 'Library', 'LaunchAgents', `${LABEL}.plist`);
  const h = homedir();
  const body = plist({
    node: process.execPath,
    script: join(ROOT, 'tools', 'factory-cron.mjs'),
    path: `${h}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
    logFile: join(dir, 'cron.log'),
  });
  const domain = `gui/${process.getuid?.()}`;
  const same = existsSync(file) && readFileSync(file, 'utf8') === body;
  const loaded = spawnSync('launchctl', ['print', `${domain}/${LABEL}`]).status === 0;
  if (same && loaded) return console.log(`${LABEL}: already installed and loaded`);
  if (loaded) spawnSync('launchctl', ['bootout', `${domain}/${LABEL}`]);
  writeFileSync(file, body);
  const r = spawnSync('launchctl', ['bootstrap', domain, file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`launchctl bootstrap failed: ${r.stderr.trim()}`);
  console.log(`${LABEL}: written to ${file} and loaded (every 15 minutes)`);
}

/**
 * Start one run now, detached, in the machine's login session: `--start <id>`.
 * macOS: a one-shot LaunchAgent in the gui domain, so the harness reaches its
 * Keychain sign-in. A plain --run over ssh has no Keychain and fails with
 * "Not logged in". Linux: a detached --run. The run uses the lock as --run does.
 */
function startDetached(id) {
  const schedule = loadSchedule();
  if (!schedule.runs.some((r) => runId(r) === id)) throw new Error(`no run ${id} in ops/schedule.json (an id is the target, or <target>:<job>)`);
  const h = lockHolder(join(home(), 'lock'));
  const run = schedule.runs.find((r) => runId(r) === id);
  if (h && takesLock(run)) throw new Error(`the lock is held by ${h.target ?? h.what} (pid ${h.pid}); start ${id} when it ends`);
  const script = join(ROOT, 'tools', 'factory-cron.mjs');
  if (process.platform !== 'darwin') {
    spawn(process.execPath, [script, '--run', id], { detached: true, stdio: 'ignore' }).unref();
    return console.log(`${id}: started, detached. Log: ~/.factory/cron/logs/`);
  }
  const dir = home();
  mkdirSync(dir, { recursive: true });
  const label = `${LABEL}.start`;
  const file = join(dir, 'start.plist');
  const hd = homedir();
  writeFileSync(file, plist({
    node: process.execPath, script, label, extraArgs: ['--run', id], interval: null,
    path: `${hd}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
    logFile: join(dir, 'cron.log'),
  }));
  const domain = `gui/${process.getuid?.()}`;
  spawnSync('launchctl', ['bootout', `${domain}/${label}`]);
  const r = spawnSync('launchctl', ['bootstrap', domain, file], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`launchctl bootstrap failed: ${r.stderr.trim()}`);
  console.log(`${id}: started in the login session. --status shows it; log in ~/.factory/cron/logs/`);
}

async function main(args) {
  const [cmd, arg] = args;
  if (cmd === '--status') return status();
  if (cmd === '--dry-run') {
    const schedule = loadSchedule();
    const harnesses = loadHarnesses();
    const p = validate(schedule, targetNames(), harnesses, (t) => targetIsPublic(t));
    const h = args[1] === '--harness' ? args[2] : null;
    console.log(`dry run: starts nothing. schedule ${schedule.paused ? 'PAUSED in git' : 'active'}; ${p.length ? `INVALID: ${p.join('; ')}` : 'valid'}`);
    for (const line of dryRun(schedule, harnesses, { harness: h, isPublic: (t) => targetIsPublic(t) })) console.log(line);
    return;
  }
  if (cmd === '--check') {
    const p = validate(loadSchedule(), targetNames(), loadHarnesses(), (t) => targetIsPublic(t));
    if (p.length) { console.error(p.join('\n')); process.exit(1); }
    return console.log('ops/schedule.json: valid');
  }
  if (cmd === '--install') return install();
  if (cmd === '--pause') {
    mkdirSync(home(), { recursive: true });
    writeFileSync(join(home(), 'paused'), new Date().toISOString() + '\n');
    return console.log('paused on this machine; a run in progress continues. --resume to undo.');
  }
  if (cmd === '--resume') {
    rmSync(join(home(), 'paused'), { force: true });
    return console.log('resumed on this machine');
  }
  if (cmd === '--start') {
    if (!arg) throw new Error('--start needs a run id (a target, or <target>:<job>)');
    return startDetached(arg);
  }
  if (cmd === '--run') {
    if (!arg) throw new Error('--run needs a run id (a target, or <target>:<job>)');
    return tick(arg);
  }
  if (cmd) throw new Error(`unknown option ${cmd}`);
  return tick();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => { log(err.message); process.exit(1); });
}
