// Checks that every target playbook has the same shape (standards/factory.md
// §11): the same `## ` sections in the same order, and a `json
// factory-target` block with the same fields and types. It also refuses
// harness-only tool names in the playbooks and the factory standard, and a
// schedule budget that differs from the target's budget, and checks the
// light repo registry ops/light.json (standards/factory.md §15).
//
// Usage: node tools/targets-lint.mjs            the offline checks (CI runs these)
//        node tools/targets-lint.mjs --live     also: the labels exist in each issue repo, and each
//                                               issue repo's AGENTS.md points at the factory and its playbook (gh)
//        node tools/targets-lint.mjs --json     the result as JSON
// Exit 1 on a problem. Node built-ins only.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The sections of a target playbook, in order (standards/factory.md §11). */
export const SECTIONS = [
  'Trigger words', 'Repos', 'Platforms', 'Labels', 'Milestones', 'Queue', 'Worktrees', 'Gate', 'Ship path',
  'Deploy and release', 'Versioning', 'Store', 'Site', 'Changelog', 'Feedback', 'Telemetry', 'Operations',
  'Privacy', 'House documents', 'Questions', 'Report', 'Budget', 'Model floor', 'Intake', 'Never',
];

const TIERS = ['small', 'standard', 'deep'];
const ROLES = ['needs-decision', 'ready-for-human', 'security', 'workflow'];
const REPO = /^[\w.-]+\/[\w.-]+$/;
const isObj = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStrList = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Intake source kinds and their own fields (standards/intake.md §5). */
export const INTAKE_KINDS = { tasks: ['system', 'area', 'workspace', 'project'], inbox: ['workspace'], file: ['repo', 'path'], notes: ['note'] };

/** The fields of a factory-target block: name -> check that returns a problem or null. */
export const FIELDS = {
  public: (v) => (typeof v === 'boolean' ? null : 'must be true or false (true only when every repo is public)'),
  tracker: (v) => (typeof v === 'string' && REPO.test(v) ? null : 'must be owner/repo'),
  issueRepos: (v, t) => (isStrList(v) && v.every((r) => REPO.test(r)) && v[0] === t.tracker ? null : 'must list owner/repo, the tracker first'),
  codeRepos: (v) => (isStrList(v) && v.every((r) => REPO.test(r)) ? null : 'must list owner/repo (can be empty)'),
  milestonesDoc: (v) => (typeof v === 'string' && v.endsWith('.md') ? null : 'must be the path of a .md file'),
  labels: (v) => {
    if (!isObj(v)) return 'must be an object';
    const keys = Object.keys(v).sort().join(',');
    if (keys !== [...ROLES].sort().join(',')) return `must have exactly ${ROLES.join(', ')}`;
    if (!isStrList(v.workflow)) return 'workflow must be a list of labels';
    return ['needs-decision', 'ready-for-human', 'security'].every((k) => typeof v[k] === 'string' && v[k]) ? null : 'each role needs a label';
  },
  first: (v) => (isStrList(v) ? null : 'must be a list of labels (can be empty)'),
  branchPrefix: (v) => (typeof v === 'string' && /[/-]$/.test(v) ? null : 'must end with / or -'),
  shipPath: (v) => (['pr', 'land-queue'].includes(v) ? null : 'must be pr or land-queue'),
  mergeMethod: (v, t) => {
    if (t.shipPath === 'land-queue') return v === 'land-queue' ? null : 'must be land-queue for a land queue';
    return ['squash', 'merge', 'rebase'].includes(v) ? null : 'must be squash, merge or rebase';
  },
  worktrees: (v, t) => {
    if (!isObj(v)) return 'must map owner/repo to a path';
    for (const [r, p] of Object.entries(v)) if (!REPO.test(r) || typeof p !== 'string' || !/^(~\/|\/)/.test(p)) return `${r}: must be owner/repo to an absolute or ~/ path`;
    const missing = [...t.issueRepos ?? [], ...t.codeRepos ?? []].filter((r) => !(r in v));
    return missing.length ? `no worktree for ${missing.join(', ')}` : null;
  },
  gates: (v) => {
    if (!Array.isArray(v) || !v.length) return 'must list at least one gate rule';
    for (const [i, g] of v.entries()) {
      if (!isObj(g) || typeof g.match !== 'string') return `[${i}]: needs match`;
      try { new RegExp(g.match); } catch { return `[${i}]: match is not a regular expression`; }
      if (g.gate !== null && typeof g.gate !== 'string') return `[${i}]: gate must be a command or null (CI only)`;
      if (g.gate === null && typeof g.ci !== 'string') return `[${i}]: a null gate needs ci (what CI checks)`;
    }
    return null;
  },
  workspace: (v) => (typeof v === 'string' && /^[a-z0-9-]+$/.test(v) ? null : 'must be a Starlings workspace slug (<slug>.starlings.work)'),
  report: (v) => (isObj(v) && v.channel === 'workspace' && typeof v.fallback === 'string' && v.fallback.includes('<target>') ? null : 'must be { channel: "workspace", fallback: a path with <target> }'),
  modelFloor: (v) => (isObj(v) && TIERS.includes(v.code) && TIERS.includes(v.docs) && Object.keys(v).length === 2 ? null : `must be { code, docs }, each one of ${TIERS.join(', ')}`),
  riskPaths: (v, t) => {
    if (!Array.isArray(v)) return 'must list rules { match, why, repo?, level? } (can be empty)';
    const repos = new Set([...t.issueRepos ?? [], ...t.codeRepos ?? [], ...Object.keys(t.worktrees ?? {})]);
    for (const [i, r] of v.entries()) {
      if (!isObj(r) || typeof r.match !== 'string' || typeof r.why !== 'string' || !r.why) return `[${i}]: needs match and why`;
      try { new RegExp(r.match, 'i'); } catch { return `[${i}]: match is not a regular expression`; }
      if (r.repo != null && !repos.has(r.repo)) return `[${i}]: repo ${r.repo} is not a repo of the target`;
      if (r.level != null && !['high', 'medium'].includes(r.level)) return `[${i}]: level must be high or medium`;
      const extra = Object.keys(r).filter((k) => !['match', 'why', 'repo', 'level'].includes(k));
      if (extra.length) return `[${i}]: unknown key ${extra.join(', ')}`;
    }
    return null;
  },
  deployCheck: (v, t) => {
    if (v === null) return null;
    if (!isObj(v) || !Array.isArray(v.checks) || !v.checks.length) return 'must be null (no deploy check) or { checks: [{ repo, url, commit }], tries?, delaySeconds? }';
    const extra = Object.keys(v).filter((k) => !['checks', 'tries', 'delaySeconds'].includes(k));
    if (extra.length) return `unknown key ${extra.join(', ')}`;
    if (v.tries !== undefined && !(Number.isInteger(v.tries) && v.tries > 0)) return 'tries must be a whole number > 0';
    if (v.delaySeconds !== undefined && !(typeof v.delaySeconds === 'number' && v.delaySeconds >= 0)) return 'delaySeconds must be a number >= 0';
    const repos = new Set([...t.issueRepos ?? [], ...t.codeRepos ?? []]);
    for (const [i, c] of v.checks.entries()) {
      if (!isObj(c)) return `checks[${i}]: must be { repo, url, commit }`;
      if (!repos.has(c.repo)) return `checks[${i}]: repo ${c.repo} is not a repo of the target`;
      if (typeof c.url !== 'string' || !/^https:\/\/[^\s/]+\/\S*$/.test(c.url)) return `checks[${i}]: url must be an https URL`;
      if (typeof c.commit !== 'string' || !/^[\w-]+(\.[\w-]+)*$/.test(c.commit)) return `checks[${i}]: commit must name the JSON field that reports the commit (a dot path)`;
      const more = Object.keys(c).filter((k) => !['repo', 'url', 'commit'].includes(k));
      if (more.length) return `checks[${i}]: unknown key ${more.join(', ')}`;
    }
    return null;
  },
  intake: (v) => {
    if (!Array.isArray(v)) return 'must list the sources that are not GitHub (can be empty), standards/intake.md §2';
    for (const [i, x] of v.entries()) {
      if (!isObj(x) || !(x.source in INTAKE_KINDS)) return `[${i}]: source must be one of ${Object.keys(INTAKE_KINDS).join(', ')}`;
      if (!['run', 'intake', 'skill', 'planned'].includes(x.by)) return `[${i}]: by must be run, intake, skill or planned`;
      if (x.by === 'skill' && !(typeof x.skill === 'string' && x.skill)) return `[${i}]: by skill needs skill (its name)`;
      if (x.by === 'planned' && !(typeof x.issue === 'string' && /^https:\/\/github\.com\//.test(x.issue))) return `[${i}]: by planned needs issue (a GitHub link)`;
      const allowed = new Set(['source', 'by', 'skill', 'auto', 'issue', 'why', ...INTAKE_KINDS[x.source]]);
      const extra = Object.keys(x).filter((k) => !allowed.has(k));
      if (extra.length) return `[${i}]: unknown key ${extra.join(', ')}`;
      if (x.source === 'tasks' && !(x.system === 'septena' ? typeof x.project === 'string' && x.area === undefined && x.workspace === undefined : x.system === 'starlings' && typeof x.workspace === 'string' && typeof x.project === 'string')) return `[${i}]: tasks needs system septena with project (its project in the Apps area), or system starlings with workspace and project`;
      if (x.by === 'intake' && !(x.source === 'tasks' && x.system === 'septena')) return `[${i}]: by intake is only for Septena tasks (INTAKE.md)`;
      if (x.source === 'inbox' && !(typeof x.workspace === 'string' && x.workspace)) return `[${i}]: inbox needs workspace`;
      if (x.source === 'notes' && !(typeof x.note === 'string' && x.note)) return `[${i}]: notes needs note (the note's name)`;
      if (x.auto !== undefined && !(typeof x.auto === 'string' && x.by === 'skill')) return `[${i}]: auto is a text, only with by skill`;
      if (x.source === 'file' && !(typeof x.repo === 'string' && REPO.test(x.repo) && typeof x.path === 'string')) return `[${i}]: file needs repo and path`;
    }
    return null;
  },
  budget: (v) => (isObj(v) && Number.isInteger(v.issues) && v.issues > 0 && v.hours > 0 && Number.isInteger(v.tracks) && v.tracks > 0 && Number.isInteger(v.tokens) && v.tokens > 0 ? null : 'must be { issues, hours, tracks, tokens }, each > 0'),
};
const OPTIONAL = new Set(['toolchains', 'skipMilestones', 'mediumMerge', 'issueLabels']);

/** Names that only one harness has. RUN.md and the standard speak of capabilities, not these. */
export const BANNED = [
  [/AskUserQuestion/, 'AskUserQuestion (a Claude Code tool)'],
  [/\bAgent tool\b/, 'the Agent tool (Claude Code)'],
  [/\bsubagents?\b/i, 'subagent (say "a separate session" or "the build step")'],
  [/\b(haiku|sonnet|opus)\b/i, 'a Claude model name (say the tier: small, standard, deep)'],
  [/\bask_decision\b/, 'ask_decision (a connector tool; say "queue the question", RUN.md says how)'],
  [/\btasks_[a-z_]+\b/, 'a septena-tasks connector tool name'],
  [/factory-day/, 'the factory-day Claude skill (RUN.md is the procedure)'],
];

const sections = (md) => [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1].trim());
const block = (md) => /```json factory-target\n([\s\S]*?)\n```/.exec(md)?.[1];

/** The problems of one playbook. Pure. */
export function lintTarget(name, md) {
  const p = [];
  const s = sections(md);
  if (s.join('|') !== SECTIONS.join('|')) {
    const missing = SECTIONS.filter((x) => !s.includes(x));
    const extra = s.filter((x) => !SECTIONS.includes(x));
    p.push(`sections differ from the skeleton${missing.length ? `; missing: ${missing.join(', ')}` : ''}${extra.length ? `; extra: ${extra.join(', ')}` : ''}${!missing.length && !extra.length ? '; wrong order' : ''}`);
  }
  if (!md.startsWith(`# Target: `)) p.push('first line must be "# Target: <Name>"');
  const raw = block(md);
  if (!raw) return [...p, 'no ```json factory-target block'];
  let t;
  try { t = JSON.parse(raw); } catch (e) { return [...p, `factory-target is not JSON: ${e.message}`]; }
  for (const [k, check] of Object.entries(FIELDS)) {
    if (!(k in t)) { p.push(`factory-target: missing ${k}`); continue; }
    const e = check(t[k], t);
    if (e) p.push(`factory-target.${k}: ${e}`);
  }
  for (const k of Object.keys(t)) if (!(k in FIELDS) && !OPTIONAL.has(k)) p.push(`factory-target: unknown field ${k}`);
  for (const [repo, label] of Object.entries(t.issueLabels ?? {})) if (!t.issueRepos?.includes(repo) || typeof label !== 'string') p.push(`factory-target: issueLabels ${repo} must name an issue repo and one label`);
  if ('mediumMerge' in t) {
    const repos = new Set([...t.issueRepos ?? [], ...t.codeRepos ?? []]);
    if (!Array.isArray(t.mediumMerge) || !t.mediumMerge.every((r) => repos.has(r))) p.push('factory-target: mediumMerge must list repos of the target');
  }
  p.push(...banned(md));
  p.push(...handSteps(md));
  return p;
}

/** A paragraph that hands mz a key, secret or dashboard step. Standard §2 makes those agent work. */
const HAND_TO_MZ = /ready-for-human|\bmz (must |does |sets |creates |adds |pastes |generates |copies )/i;
const AGENT_WORK = /\b(api key|private key|token|secret|dashboard|console setting|keychain)\b/i;
export function handSteps(text) {
  const out = [];
  let line = 1;
  const prose = text.replace(/```[\s\S]*?```/g, (m) => m.replace(/[^\n]/g, ''));
  for (const para of prose.split(/\n(?=\s*\n|\s*- |\s*\d+\. )/)) {
    if (HAND_TO_MZ.test(para) && AGENT_WORK.test(para)) {
      out.push(`line ${line + (para.startsWith('\n') ? 1 : 0)}: hands mz a key, secret or dashboard step; that is agent work (standards/factory.md §2)`);
    }
    line += para.split('\n').length;
  }
  return out;
}

/** One line per harness-only name in a text. */
export function banned(text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    for (const [re, what] of BANNED) if (re.test(line)) out.push(`line ${i + 1}: ${what}`);
  });
  return out;
}

/** Schedule budget hours and tokens must equal the target's budget (factory runs only; job runs set their own budget). */
export function scheduleProblems(schedule, targets) {
  const p = [];
  for (const r of schedule.runs) {
    if (r.job) continue;
    const t = targets[r.target];
    if (t?.budget && r.budgetHours !== t.budget.hours) p.push(`ops/schedule.json ${r.target}: budgetHours ${r.budgetHours} differs from targets/${r.target}.md budget.hours ${t.budget.hours}`);
    if (t?.budget && r.budgetTokens !== t.budget.tokens) p.push(`ops/schedule.json ${r.target}: budgetTokens ${r.budgetTokens} differs from targets/${r.target}.md budget.tokens ${t.budget.tokens}`);
  }
  return p;
}

/**
 * Every harness in ops/harnesses.json declares its guardrails
 * (standards/factory.md §10): `limits` with `turns` and `tokens` per issue
 * for each tier, and the `privateCode` and `provider` that decide where
 * private code may go.
 */
export function harnessProblems(harnesses) {
  const p = [];
  for (const [name, h] of Object.entries(harnesses)) {
    if (name.startsWith('_')) continue;
    const at = `ops/harnesses.json ${name}`;
    if (typeof h.privateCode !== 'boolean') p.push(`${at}: privateCode must be true or false`);
    if (typeof h.provider !== 'string' || !h.provider) p.push(`${at}: provider must be named`);
    if (h.privateCode === true && h.provider !== 'anthropic') p.push(`${at}: only an anthropic provider may have privateCode true`);
    if (!isObj(h.limits)) { p.push(`${at}: limits must give turns and tokens per tier (${TIERS.join(', ')})`); continue; }
    for (const tier of TIERS) {
      const l = h.limits[tier];
      if (!isObj(l) || !Number.isInteger(l.turns) || l.turns <= 0 || !Number.isInteger(l.tokens) || l.tokens <= 0) p.push(`${at}: limits.${tier} must be { turns, tokens }, each a whole number > 0`);
    }
  }
  return p;
}

/** The light standards, in order (standards/factory.md §15). */
export const LIGHT = ['agents', 'changelog', 'versioning', 'gates', 'privacy'];
const LIGHT_ALWAYS = ['agents', 'gates'];
const LIGHT_REF = /^(?:[\w.-]+\/[\w.-]+)?#\d+$/;

/**
 * ops/light.json (standards/factory.md §15): each light repo has a valid
 * shape, privacy applies exactly when it ships, and no target names it.
 */
export function lightProblems(light, targets) {
  const p = [];
  const at = (r, i) => `ops/light.json ${r?.repo ?? `repos[${i}]`}`;
  if (!isObj(light) || !Array.isArray(light.repos)) return ['ops/light.json: must be { standards, repos: [...] }'];
  if (!isStrList(light.standards) || light.standards.join('|') !== LIGHT.join('|')) p.push(`ops/light.json: standards must be ${LIGHT.join(', ')}`);
  const owned = new Map();
  for (const [name, t] of Object.entries(targets)) {
    for (const r of [...t.issueRepos ?? [], ...t.codeRepos ?? [], ...Object.keys(t.worktrees ?? {})]) owned.set(r.toLowerCase(), name);
  }
  const seen = new Set();
  light.repos.forEach((r, i) => {
    if (!isObj(r)) { p.push(`${at(null, i)}: must be an object`); return; }
    const extra = Object.keys(r).filter((k) => !['name', 'repo', 'path', 'ships', 'apply', 'issues'].includes(k));
    if (extra.length) p.push(`${at(r, i)}: unknown key ${extra.join(', ')}`);
    if (typeof r.name !== 'string' || !r.name) p.push(`${at(r, i)}: needs name`);
    if (typeof r.repo !== 'string' || !REPO.test(r.repo)) { p.push(`${at(r, i)}: repo must be owner/repo`); return; }
    const key = r.repo.toLowerCase();
    if (seen.has(key)) p.push(`${at(r, i)}: listed twice`);
    seen.add(key);
    if (owned.has(key)) p.push(`${at(r, i)}: is a repo of target ${owned.get(key)}; a repo is a target or a light repo, never both`);
    if (r.path !== null && !(typeof r.path === 'string' && /^(~\/|\/)/.test(r.path))) p.push(`${at(r, i)}: path must be an absolute or ~/ path, or null`);
    if (typeof r.ships !== 'boolean') p.push(`${at(r, i)}: ships must be true or false`);
    if (!isStrList(r.apply) || r.apply.some((n) => !LIGHT.includes(n))) { p.push(`${at(r, i)}: apply must list light standards (${LIGHT.join(', ')})`); return; }
    for (const n of LIGHT_ALWAYS) if (!r.apply.includes(n)) p.push(`${at(r, i)}: apply must include ${n}`);
    if (r.ships === true && !r.apply.includes('privacy')) p.push(`${at(r, i)}: ships, so apply must include privacy`);
    if (r.ships === false && r.apply.includes('privacy')) p.push(`${at(r, i)}: privacy applies only when ships is true`);
    if (!isObj(r.issues)) { p.push(`${at(r, i)}: issues must map a standard to #n or owner/repo#n (can be empty)`); return; }
    for (const [n, ref] of Object.entries(r.issues)) {
      if (!r.apply.includes(n)) p.push(`${at(r, i)}: issues.${n} names a standard that is not in apply`);
      if (typeof ref !== 'string' || !LIGHT_REF.test(ref)) p.push(`${at(r, i)}: issues.${n} must be #n or owner/repo#n`);
    }
  });
  return p;
}

// ---------- live checks ----------

/** The labels an issue repo needs (standards/factory.md §3). A `first` label scoped via `issueLabels` is required only on the repo(s) it scopes. */
export function requiredLabels(t, repo) {
  const scoped = new Set(Object.values(t.issueLabels ?? {}));
  const first = repo
    ? t.first.filter((l) => !scoped.has(l) || t.issueLabels?.[repo] === l)
    : t.first;
  return [
    'ready-for-agent', t.labels['needs-decision'], t.labels['ready-for-human'], 'blocked', 'wontfix',
    'agent:building', 'agent:review', 'agent:failed', 'model:small', 'model:standard', 'model:deep',
    'priority:p1', 'priority:p2', 'priority:p3', 'risk:low', 'risk:medium', 'risk:high', t.labels.security, ...t.labels.workflow, ...first,
  ];
}

/** Whether an AGENTS.md points at the factory and at this target's playbook. */
export function agentsPointer(text, name) {
  const factory = /michellzappa\/factory|~\/Dev\/factory/.test(text);
  const playbook = new RegExp(`targets/${name}\\.md`).test(text);
  return { factory, playbook };
}

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function live(name, t) {
  const p = [];
  for (const repo of t.issueRepos) {
    let have;
    try { have = new Set(gh(['label', 'list', '-R', repo, '--limit', '500', '--json', 'name', '-q', '.[].name']).split('\n').filter(Boolean)); }
    catch (e) { p.push(`${repo}: cannot list labels (${String(e.stderr || e.message).trim().split('\n')[0]})`); continue; }
    const missing = requiredLabels(t, repo).filter((l) => !have.has(l));
    if (missing.length) p.push(`${repo}: missing labels ${missing.join(', ')}`);
  }
  // The issue repos only: an agent starts a run there. Code repos are read during the work.
  for (const repo of t.issueRepos) {
    let text = '';
    try { text = Buffer.from(gh(['api', `repos/${repo}/contents/AGENTS.md`, '-q', '.content']), 'base64').toString('utf8'); }
    catch { p.push(`${repo}: no AGENTS.md`); continue; }
    const a = agentsPointer(text, name);
    if (!a.factory || !a.playbook) p.push(`${repo}: AGENTS.md does not point at ${[!a.factory && 'the factory repo', !a.playbook && `targets/${name}.md`].filter(Boolean).join(' or ')}`);
  }
  return p;
}

/** README.md links every standard and every target playbook, so its tables cannot fall behind the folders. */
export function readmeProblems(readme, standards, targets) {
  const missing = [...standards.map((n) => `standards/${n}.md`), ...targets.map((n) => `targets/${n}.md`)].filter((path) => !readme.includes(`](${path})`));
  return missing.map((path) => `README.md does not link ${path}`);
}

function main(argv) {
  const files = readdirSync(join(ROOT, 'targets')).filter((f) => f.endsWith('.md')).sort();
  const result = {};
  const blocks = {};
  for (const f of files) {
    const name = f.slice(0, -3);
    const md = readFileSync(join(ROOT, 'targets', f), 'utf8');
    result[name] = lintTarget(name, md);
    try { blocks[name] = JSON.parse(block(md)); } catch { /* reported */ }
  }
  const std = banned(readFileSync(join(ROOT, 'standards', 'factory.md'), 'utf8')).map((l) => `standards/factory.md ${l}`);
  const run = banned(readFileSync(join(ROOT, 'RUN.md'), 'utf8')).map((l) => `RUN.md ${l}`);
  const sched = scheduleProblems(JSON.parse(readFileSync(join(ROOT, 'ops', 'schedule.json'), 'utf8')), blocks);
  const harn = harnessProblems(JSON.parse(readFileSync(join(ROOT, 'ops', 'harnesses.json'), 'utf8')));
  const light = lightProblems(JSON.parse(readFileSync(join(ROOT, 'ops', 'light.json'), 'utf8')), blocks);
  if (argv.includes('--live')) for (const [name, t] of Object.entries(blocks)) if (!result[name].length) result[name].push(...live(name, t));
  const names = (dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  const readme = readmeProblems(readFileSync(join(ROOT, 'README.md'), 'utf8'), names('standards'), names('targets'));
  const general = [...std, ...run, ...sched, ...harn, ...light, ...readme];
  if (argv.includes('--json')) console.log(JSON.stringify({ targets: result, general }, null, 2));
  else {
    for (const [name, p] of Object.entries(result)) console.log(p.length ? `${name}: FAIL\n${p.map((x) => `  - ${x}`).join('\n')}` : `${name}: ok`);
    console.log(general.length ? `general: FAIL\n${general.map((x) => `  - ${x}`).join('\n')}` : 'general: ok');
  }
  if (general.length || Object.values(result).some((p) => p.length)) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
