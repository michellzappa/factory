// The guard of a factory run (standards/factory.md §10, Guard; RUN.md steps
// 2, 8 and 10). It enforces in code what a session forgets in prose: the run
// budget, the limits per issue, no waiting in a build session, a green gate
// before a review, and merges only through tools/merge.mjs.
//
// Usage: node tools/run-guard.mjs start <target>       register this session as a run of the target
//        node tools/run-guard.mjs status               tokens, hours and issues against the limits (exit 1: over)
//        node tools/run-guard.mjs extend --mz "<words>"
//                                                      one more budget from now. The words must be in a
//                                                      message that mz sent in this session after the last
//                                                      budget. One message buys one budget.
//        node tools/run-guard.mjs gate --issue <N>[,<N>] --dir <worktree> -- <command>
//                                                      run the gate, keep the output in a log, print the
//                                                      result only, and record it for the review
//        node tools/run-guard.mjs hook                 the check before a tool call (tools/guard-hook.sh)
// Options: --session <id> (default: the session id in the environment).
//
// factory-state.mjs --report-skeleton also registers the session, so a run
// that skips `start` is guarded too. State: ~/.factory/runs/<session>.json
// (FACTORY_RUNS sets another folder). The token count comes from the
// session's transcripts, separate sessions included. Node built-ins only.

import { execFileSync, spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadTargets } from './blast-radius.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const runsDir = () => process.env.FACTORY_RUNS || join(homedir(), '.factory', 'runs');
const projectsDir = () => join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
const okSession = (s) => /^[A-Za-z0-9_-]+$/.test(s ?? '');

/** Files that only a compiler can check. */
export const APP_CODE = /\.(swift|kt|kts|java|m|mm|cs|xaml|rs)$|\.pbxproj$/i;

export function loadState(session) {
  const f = join(runsDir(), `${session}.json`);
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}

function saveState(state) {
  mkdirSync(runsDir(), { recursive: true });
  const f = join(runsDir(), `${state.session}.json`);
  writeFileSync(`${f}.${process.pid}`, `${JSON.stringify(state, null, 2)}\n`);
  renameSync(`${f}.${process.pid}`, f);
}

/** Registers the session. A second call changes nothing. */
export function register(target, session, now = new Date()) {
  if (!okSession(session)) return null;
  const old = loadState(session);
  if (old) return old;
  const budget = loadTargets()[target]?.budget;
  if (!budget) throw new Error(`no budget for target ${target}`);
  const at = now.toISOString();
  const state = {
    session, target, startedAt: at, budgetAt: at, budget,
    limit: { tokens: budget.tokens, issues: budget.issues, until: new Date(now.getTime() + budget.hours * 3600_000).toISOString() },
    claimed: [], gates: {}, extensions: [],
  };
  saveState(state);
  return state;
}

/** Tokens and turns of one transcript since a time. Cache reads count. One turn is one message id. */
export function usageOf(text, since = '') {
  const seen = new Map();
  let model = '';
  for (const l of text.split('\n')) {
    if (!l.includes('"usage"')) continue;
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    const u = o.message?.usage;
    if (o.type !== 'assistant' || !u || o.message.model === '<synthetic>' || (since && o.timestamp < since)) continue;
    model = o.message.model;
    const n = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0) + (u.output_tokens ?? 0);
    const id = o.message.id ?? o.uuid;
    seen.set(id, Math.max(n, seen.get(id) ?? 0));
  }
  return { tokens: [...seen.values()].reduce((a, b) => a + b, 0), turns: seen.size, model };
}

function findTranscript(session) {
  const root = projectsDir();
  if (!existsSync(root)) return null;
  for (const d of readdirSync(root)) {
    const f = join(root, d, `${session}.jsonl`);
    if (existsSync(f)) return f;
  }
  return null;
}

/** The usage of the run: the total, and one row per separate session. */
export function readUsage(transcript, since) {
  const agents = [];
  if (!transcript || !existsSync(transcript)) return { tokens: 0, agents, known: false };
  let tokens = usageOf(readFileSync(transcript, 'utf8'), since).tokens;
  const dir = join(transcript.replace(/\.jsonl$/, ''), 'subagents');
  const files = existsSync(dir) ? readdirSync(dir, { recursive: true }).map(String) : [];
  for (const f of files.filter((x) => x.endsWith('.jsonl'))) {
    const u = usageOf(readFileSync(join(dir, f), 'utf8'), since);
    if (!u.turns) continue;
    let description = '';
    try { description = JSON.parse(readFileSync(join(dir, f.replace(/\.jsonl$/, '.meta.json')), 'utf8')).description ?? ''; } catch { /* none yet */ }
    agents.push({ id: f.replace(/^.*agent-|\.jsonl$/g, ''), description, ...u });
    tokens += u.tokens;
  }
  return { tokens, agents, known: true };
}

export const issuesIn = (text) => [...new Set([...String(text).matchAll(/#(\d+)/g)].map((m) => Number(m[1])))];
const isReview = (d) => /\breview/i.test(d);

/** The limits of the tier that a model id belongs to. An unknown model gets the deep limits. */
export function limitsFor(model, harness) {
  const tier = Object.keys(harness.tiers).find((t) => String(model).toLowerCase().includes(harness.tiers[t])) ?? 'deep';
  return { tier, ...harness.limits[tier] };
}

/** Every issue the run started: claimed, or named by a separate session. */
export const startedIssues = (state, usage) => new Set([...state.claimed, ...usage.agents.flatMap((a) => issuesIn(a.description))]);

/** Why the run may start nothing new, or null. */
export function overBudget(state, usage, now) {
  const m = (n) => `${Math.round(n / 1e6)}M`;
  if (usage.tokens >= state.limit.tokens) return `the run used ${m(usage.tokens)} tokens, limit ${m(state.limit.tokens)}`;
  if (now.toISOString() >= state.limit.until) return `the time budget ended at ${state.limit.until}`;
  return null;
}

/** Build tokens and turns of one issue. A session for several issues counts in equal parts. */
export function issueUsage(n, usage) {
  const rows = usage.agents.filter((a) => !isReview(a.description) && issuesIn(a.description).includes(n));
  const part = (k) => rows.reduce((t, a) => t + a[k] / issuesIn(a.description).length, 0);
  return { tokens: part('tokens'), turns: part('turns'), models: rows.map((a) => a.model) };
}

const NEXT = 'Finish what is in flight, then report (RUN.md step 11). Only a new message from mz buys more: run-guard.mjs extend --mz "<words>".';

const TIERS = ['small', 'standard', 'deep'];

/** Why a session is heavier than its work needs, or null. */
export function tooHeavy({ description, model, session, issues }, { usage, harness, issueTier }) {
  const lean = harness.sessions[isReview(description) ? 'review' : 'build'];
  if (session !== lean && !/^milestone review/i.test(description)) return `Use the lean session type "${lean}". Another type starts with about 58,000 tokens of tools and instructions, a lean one with 5,000.`;
  if (!model) return `Name the model: ${TIERS.map((t) => `${harness.tiers[t]} (${t})`).join(', ')}. Without it the session runs on the model of the run.`;
  if (!issues.length) return null;
  const asked = TIERS.indexOf(limitsFor(model, harness).tier);
  const label = Math.max(...issues.map((n) => TIERS.indexOf(issueTier(n))));
  if (!isReview(description)) {
    return asked > label ? `Too heavy: the issue is ${TIERS[label]} tier, so use ${harness.tiers[TIERS[label]]}. Only a failed gate or review raises the label (standards/factory.md §8, Escalate).` : null;
  }
  const authors = usage.agents.filter((a) => !isReview(a.description) && issuesIn(a.description).some((n) => issues.includes(n))).map((a) => TIERS.indexOf(limitsFor(a.model, harness).tier));
  const max = Math.min(2, (authors.length ? Math.max(...authors) : label) + 1);
  return asked > max ? `Too heavy: the author ran on the ${TIERS[max - 1]} tier, so review with ${harness.tiers[TIERS[max]]} at most.` : null;
}

/** The tier of an issue from its labels. No label, or no answer from GitHub, is standard. */
export function tierOf(labels) {
  return TIERS.find((t) => labels.includes(`model:${t}`)) ?? 'standard';
}

/** Why a separate session must not start, or null. */
export function checkStart({ description, model, session }, { state, usage, harness, now, gateProblem, issueTier }) {
  const issues = issuesIn(description);
  if (!issues.length && !/^(triage|intake|milestone review)\b/i.test(description)) {
    return 'Start the description with the issue number ("#123 build the menu"), or with "Triage", "Intake" or "Milestone review". The guard counts per issue.';
  }
  const light = tooHeavy({ description, model, session, issues }, { usage, harness, issueTier });
  if (light) return light;
  const started = startedIssues(state, usage);
  const fresh = issues.filter((n) => !started.has(n));
  const over = overBudget(state, usage, now);
  if (over && (fresh.length || !issues.length)) return `Budget reached: ${over}. ${NEXT}`;
  if (fresh.length && started.size + fresh.length > state.limit.issues) return `Budget reached: ${started.size} issues started, limit ${state.limit.issues}. ${NEXT}`;
  for (const n of issues) {
    if (isReview(description)) {
      const p = gateProblem(n);
      if (p) return `No review of #${n} yet: ${p}. Run: node ~/Dev/factory/tools/run-guard.mjs gate --issue ${n} --dir <worktree> -- <gate command>. It skips the command when no app code changed.`;
      continue;
    }
    const u = issueUsage(n, usage);
    const limits = [model, ...u.models].filter(Boolean).map((x) => limitsFor(x, harness));
    const tokens = Math.max(0, ...limits.map((l) => l.tokens)) || harness.limits.deep.tokens;
    const turns = Math.max(0, ...limits.map((l) => l.turns)) || harness.limits.deep.turns;
    if (u.tokens >= tokens || u.turns >= turns) return `#${n} reached its limit: ${Math.round(u.tokens / 1e6)}M tokens and ${Math.round(u.turns)} turns, limit ${tokens / 1e6}M and ${turns}. Stop the issue and propose a split on it (RUN.md step 10).`;
  }
  return null;
}

const RAW_MERGE = /\bgh\s+pr\s+merge\b|\/pulls\/\d+\/merge\b|\bmergePullRequest\b/;
const SAVE = /^\s*(cd\s+\S+\s*&&\s*)?git\s+(-C\s+\S+\s+)?(status|diff|log|add|commit)\b[^;&|`$]*(&&\s*git\s+(-C\s+\S+\s+)?(status|diff|log|add|commit)\b[^;&|`$]*)*$/;

/** Why a command waits too long for a build session, or null. */
export function waits(input) {
  const c = String(input.command ?? '');
  if (input.run_in_background) return 'it runs in the background';
  if (Number(input.timeout ?? 0) > 270_000) return 'its timeout is over 270 seconds';
  if (/\b(nohup|setsid|disown)\b/.test(c)) return 'it detaches a process';
  if (/\b(for|while|until)\b[\s\S]*\bsleep\b/.test(c)) return 'it polls in a loop';
  if ([...c.matchAll(/\bsleep\s+(\d+)/g)].some((m) => Number(m[1]) >= 60)) return 'it sleeps';
  if (/\s--watch\b/.test(c)) return 'it watches';
  return null;
}

/** The issue that a claim command starts, or null (RUN.md step 8.1). */
export function claimOf(command) {
  const m = /\bgh\s+issue\s+edit\s+(\d+)\b/.exec(command);
  return m && /--add-label[= ]\S*agent:building/.test(command) ? Number(m[1]) : null;
}

/** The decision for one tool call: null allows it, a string is the reason to refuse it. */
export function decide(input, ctx) {
  const { state, harness, now } = ctx;
  const tool = input.tool_name;
  const args = input.tool_input ?? {};
  const command = tool === 'Bash' ? String(args.command ?? '') : '';
  if (RAW_MERGE.test(command)) return 'Merge with node ~/Dev/factory/tools/merge.mjs <repo> <PR>. It refuses a red check and a failed review.';
  if (/delegate_task$/.test(tool)) return 'The guard cannot count the tokens of this kind of session. Use the separate session of your own harness.';
  if (input.agent_id) {
    const wait = tool === 'Bash' ? waits(args) : /^Monitor$|background_wait$/.test(tool) ? 'it waits' : null;
    if (wait) return `A build session never waits (${wait}). Each wait over 5 minutes pays for the whole context again. Commit, then end with the line "GATE: <command>". The run session runs it and starts a fresh session with the result.`;
    const own = ctx.agentUsage(input.agent_id);
    const l = limitsFor(own.model, harness);
    if ((own.tokens >= l.tokens || own.turns >= l.turns) && !SAVE.test(command)) {
      return `This session reached its limit: ${Math.round(own.tokens / 1e6)}M tokens and ${own.turns} turns, limit ${l.tokens / 1e6}M and ${l.turns} (${l.tier} tier). Commit what you have with git, then end. Say what is done, what is left, and how to split the rest into smaller issues.`;
    }
  }
  if (tool === 'Agent' || tool === 'Task') return checkStart({ description: args.description ?? '', model: args.model, session: args.subagent_type }, { ...ctx, usage: ctx.usage() });
  const claim = claimOf(command);
  if (claim != null) {
    const usage = ctx.usage();
    const started = startedIssues(state, usage);
    if (started.has(claim)) return null;
    const over = overBudget(state, usage, now) ?? (started.size >= state.limit.issues ? `${started.size} issues started, limit ${state.limit.issues}` : null);
    if (over) return `Budget reached: ${over}. ${NEXT}`;
  }
  return null;
}

const git = (dir, ...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const appFiles = (dir, from, to) => git(dir, 'diff', '--name-only', from, to).split('\n').filter((f) => APP_CODE.test(f));

/** Why the recorded gate does not cover the worktree as it is now, or null. */
export function gateProblem(rec) {
  if (!rec) return 'no gate ran in this run';
  if (!rec.ok) return 'its last gate failed';
  try {
    if (git(rec.dir, 'status', '--porcelain', '--untracked-files=no')) return 'the worktree has changes without a commit';
    const head = git(rec.dir, 'rev-parse', 'HEAD');
    if (head !== rec.head && appFiles(rec.dir, rec.head, head).length) return 'app code changed after its last gate';
  } catch { return 'the worktree of its last gate cannot be read'; }
  return null;
}

/** A message that mz typed: not a tool result, a notification, a summary or another agent's message. */
export function mzMessages(text) {
  const out = [];
  for (const l of text.split('\n')) {
    if (!l.includes('"user"')) continue;
    let o;
    try { o = JSON.parse(l); } catch { continue; }
    if (o.type !== 'user' || o.isMeta || o.isSidechain || o.isCompactSummary) continue;
    const c = o.message?.content;
    const t = (typeof c === 'string' ? c : (Array.isArray(c) ? c : []).filter((x) => x?.type === 'text').map((x) => x.text).join('\n')).trim();
    if (!t || /^(<|\[|This session is being continued|Update on pull request|Pull request #|Delegated task|Base directory for this skill|Factory run, target|Scheduled job)/.test(t)) continue;
    out.push({ at: o.timestamp, text: t });
  }
  return out;
}

const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Grants one more budget from now, or throws. Pure. */
export function extend(state, words, messages, used, now) {
  const w = norm(words ?? '');
  if (w.length < 2) throw new Error('extend needs --mz "<the words of mz>"');
  const hit = messages.find((m) => m.at > state.budgetAt && norm(m.text).includes(w));
  if (!hit) throw new Error('no message from mz with these words after the last budget. Report, and wait for mz.');
  const b = state.budget;
  return {
    ...state,
    budgetAt: now.toISOString(),
    limit: { tokens: used.tokens + b.tokens, issues: used.issues + b.issues, until: new Date(now.getTime() + b.hours * 3600_000).toISOString() },
    extensions: [...state.extensions, { at: now.toISOString(), message: hit.at }],
  };
}

function hook() {
  let input = {};
  const deny = (reason) => console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: `Factory guard: ${reason}` } }));
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
    const state = okSession(input.session_id) ? loadState(input.session_id) : null;
    if (!state) return;
    const transcript = input.transcript_path;
    const reason = decide(input, {
      state, now: new Date(),
      harness: JSON.parse(readFileSync(join(ROOT, 'ops', 'harnesses.json'), 'utf8')).claude,
      usage: () => readUsage(transcript, state.startedAt),
      agentUsage: (id) => {
        const f = join(transcript.replace(/\.jsonl$/, ''), 'subagents', `agent-${id}.jsonl`);
        return existsSync(f) ? usageOf(readFileSync(f, 'utf8')) : { tokens: 0, turns: 0, model: '' };
      },
      gateProblem: (n) => gateProblem(state.gates[n]),
      issueTier: (n) => {
        try {
          return tierOf(execFileSync('gh', ['issue', 'view', String(n), '-R', loadTargets()[state.target].tracker, '--json', 'labels', '-q', '.labels[].name'], { encoding: 'utf8', timeout: 15_000, stdio: ['ignore', 'pipe', 'pipe'] }).split('\n'));
        } catch { return 'standard'; }
      },
    });
    if (reason) return deny(reason);
    const claim = input.tool_name === 'Bash' ? claimOf(String(input.tool_input?.command ?? '')) : null;
    if (claim != null && !state.claimed.includes(claim)) saveState({ ...state, claimed: [...state.claimed, claim] });
  } catch (err) {
    // A broken guard must not let a run spend or merge. Other calls go on.
    if (/^(Agent|Task)$/.test(input.tool_name ?? '') || RAW_MERGE.test(String(input.tool_input?.command ?? ''))) deny(`it cannot check this call (${err.message})`);
  }
}

function gate(state, argv) {
  const cut = argv.indexOf('--');
  const flag = (n) => { const i = argv.indexOf(n); return i >= 0 && (cut < 0 || i < cut) ? argv[i + 1] : undefined; };
  const command = cut >= 0 ? argv.slice(cut + 1).join(' ') : '';
  const issues = String(flag('--issue') ?? '').split(',').map(Number);
  if (!flag('--dir') || !issues.every((n) => Number.isInteger(n) && n > 0)) throw new Error('usage: gate --issue <N>[,<N>] --dir <worktree> -- <command>');
  const dir = resolve(flag('--dir').replace(/^~(?=\/)/, homedir()));
  if (git(dir, 'status', '--porcelain', '--untracked-files=no')) throw new Error('commit the change first: the gate runs on a commit');
  const head = git(dir, 'rev-parse', 'HEAD');
  const app = appFiles(dir, git(dir, 'merge-base', 'origin/main', 'HEAD'), 'HEAD');
  let ok = true;
  if (!app.length) console.log('gate: not needed before the review, no app code changed');
  else {
    if (!command) throw new Error(`app code changed (${app.length} files): give the gate command after --`);
    mkdirSync(runsDir(), { recursive: true });
    const log = join(runsDir(), `${state.session}-${issues[0]}-${head.slice(0, 7)}.log`);
    const fd = openSync(log, 'w');
    const r = spawnSync('/bin/sh', ['-c', command], { cwd: dir, stdio: ['ignore', fd, fd] });
    closeSync(fd);
    ok = r.status === 0;
    console.log(`gate: ${ok ? 'pass' : `FAIL (exit ${r.status ?? r.signal})`} at ${head.slice(0, 7)}, log ${log}`);
    if (!ok) console.log(readFileSync(log, 'utf8').trimEnd().split('\n').slice(-40).map((l) => l.slice(0, 400)).join('\n'));
  }
  const fresh = loadState(state.session);
  for (const n of issues) fresh.gates[n] = { ok, dir, head, at: new Date().toISOString() };
  saveState(fresh);
  process.exitCode = ok ? 0 : 1;
}

function main(argv) {
  const [cmd] = argv;
  if (cmd === 'hook') return hook();
  const flag = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : undefined);
  const session = flag('--session') ?? process.env.CLAUDE_CODE_SESSION_ID;
  if (!okSession(session)) throw new Error('no session id: pass --session <id>');
  if (cmd === 'start') {
    const s = register(argv[1], session);
    console.log(`guard on: ${s.target}, ${s.limit.tokens / 1e6}M tokens, ${s.limit.issues} issues, until ${s.limit.until}`);
    return;
  }
  const state = loadState(session);
  if (!state) throw new Error('this session is not registered: run-guard.mjs start <target>');
  if (cmd === 'gate') return gate(state, argv);
  const transcript = findTranscript(session);
  const usage = readUsage(transcript, state.startedAt);
  const now = new Date();
  if (cmd === 'extend') {
    if (!transcript) throw new Error('no transcript of this session: mz must start a new run');
    const next = extend(state, flag('--mz'), mzMessages(readFileSync(transcript, 'utf8')), { tokens: usage.tokens, issues: startedIssues(state, usage).size }, now);
    saveState(next);
    console.log(`one more budget: up to ${Math.round(next.limit.tokens / 1e6)}M tokens, ${next.limit.issues} issues, until ${next.limit.until}`);
    return;
  }
  if (cmd === 'status') {
    const over = overBudget(state, usage, now);
    console.log(JSON.stringify({ target: state.target, tokens: usage.known ? usage.tokens : null, issues: startedIssues(state, usage).size, limit: state.limit, over }, null, 2));
    process.exitCode = over ? 1 : 0;
    return;
  }
  throw new Error('usage: run-guard.mjs start <target> | status | extend --mz "<words>" | gate --issue <N> --dir <worktree> -- <command>');
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (err) { console.error(`run-guard: ${err.message}`); process.exitCode = 2; }
}
