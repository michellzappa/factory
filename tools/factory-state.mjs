// Loads a target's state and picks the work, as code (standards/factory.md §5,
// §7). The run's first model turn reads this JSON instead of making many `gh`
// calls and sorting the queue itself.
//
// It also lists the GitHub intake (standards/intake.md §3): stray issues on
// code repos, outside authors, private vulnerability reports.
//
// Usage: node tools/factory-state.mjs <target>                    the state as JSON
//        node tools/factory-state.mjs <target> --report-skeleton  the §10 report headings with counts
//        node tools/factory-state.mjs <target> --save <file>      also write the raw GitHub data
//        node tools/factory-state.mjs <target> --fixture <file>   read the raw data from a file, not GitHub
// <target> is a file name in targets/ without `.md` (starlings, bipe, ...).
// The target's repos and labels come from its fenced `json factory-target`
// block. One `gh api graphql` call per repo (paginated). Node built-ins only.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from './run-guard.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HOUR = 3600 * 1000;
export const STAGE = ['agent:building', 'agent:review', 'agent:failed'];
const TOOLCHAIN_ORDER = ['node', 'swift', 'android'];
const DEFAULT_TOOLCHAINS = {
  swift: '\\b(ios|iphone|ipad|mac|macos|watch|watchos|swift|swiftui|widgets?|apple|xcode)\\b',
  android: '\\b(android|kotlin|gradle)\\b',
};

/** The `json factory-target` block of a target playbook, with defaults. */
export function readTarget(markdown, name = 'target') {
  const m = /```json factory-target\n([\s\S]*?)\n```/.exec(markdown);
  if (!m) throw new Error(`targets/${name}.md has no \`\`\`json factory-target block`);
  const t = JSON.parse(m[1]);
  if (!t.tracker || !Array.isArray(t.issueRepos)) throw new Error(`targets/${name}.md: factory-target needs tracker and issueRepos`);
  return {
    name,
    codeRepos: [],
    milestonesDoc: null,
    skipMilestones: ['^Later\\b'],
    first: [],
    branchPrefix: 'factory/',
    toolchains: DEFAULT_TOOLCHAINS,
    intake: [],
    ...t,
    labels: { 'needs-decision': 'needs-decision', 'ready-for-human': 'ready-for-human', security: 'security', workflow: [], ...t.labels },
  };
}

const norm = (s) => ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

/**
 * Ranks milestone titles by the first line of the milestones document that
 * names them. Anchor lines count first: headings, table rows and lines with
 * "GitHub milestone"; any other line only when no anchor names the title.
 * Matching ignores case and punctuation. A title first named under a heading
 * with "gated" in it is gated. Titles not in the document rank last, in the
 * given order.
 */
export function rankMilestones(titles, doc) {
  const lines = [];
  let gated = false;
  for (const line of (doc ?? '').split('\n')) {
    const head = /^#{1,6}\s/.test(line);
    if (head) gated = /gated/i.test(line);
    lines.push({ text: norm(line), anchor: head || /^\s*\|/.test(line) || /github milestone/i.test(line), gated });
  }
  const at = (title, anchorOnly) => lines.findIndex((l) => (!anchorOnly || l.anchor) && l.text.includes(norm(title)));
  const found = titles.map((title, i) => {
    let line = at(title, true);
    if (line < 0) line = at(title, false);
    return { title, at: line < 0 ? Infinity : line, i, gated: line >= 0 && lines[line].gated };
  });
  found.sort((a, b) => a.at - b.at || a.i - b.i);
  return new Map(found.map((f, rank) => [f.title, { rank, inDoc: f.at !== Infinity, gated: f.gated }]));
}

/** The model tier from the issue's `model:*` label (§3). No label: standard. */
export const tier = (labels) => labels.map((l) => /^model:(small|standard|deep)$/.exec(l)?.[1]).find(Boolean) ?? 'standard';

const priority = (labels) => {
  const p = labels.map((l) => /^priority:p([1-3])$/.exec(l)?.[1]).find(Boolean);
  return p ? Number(p) : 4;
};

export function toolchain(issue, patterns = DEFAULT_TOOLCHAINS) {
  const text = `${issue.title} ${issue.labels.join(' ')}`;
  if (patterns.swift && new RegExp(patterns.swift, 'i').test(text)) return 'swift';
  if (patterns.android && new RegExp(patterns.android, 'i').test(text)) return 'android';
  return 'node';
}

/** Author associations of people who may file work. Anyone else is outside (intake §4). */
const INSIDE = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);
export const isOutside = (association, authorType) => Boolean(association) && authorType !== 'Bot' && !INSIDE.has(association);

/** Flattens the raw GraphQL pages of one repo into plain issues, PRs, milestones. */
export function flatten(raw) {
  const issues = new Map();
  const prs = new Map();
  const milestones = new Map();
  let doc = null;
  for (const { repo, pages } of raw.repos) {
    for (const page of pages) {
      const r = page.data.repository;
      if (r.doc?.text != null && doc == null && repo === raw.tracker) doc = r.doc.text;
      for (const m of r.milestones?.nodes ?? []) {
        milestones.set(`${repo}#${m.number}`, { repo, number: m.number, title: m.title, open: m.open.totalCount, closed: m.closed.totalCount });
      }
      for (const i of r.issues?.nodes ?? []) {
        issues.set(`${repo}#${i.number}`, {
          repo, number: i.number, title: i.title, url: i.url, createdAt: i.createdAt, updatedAt: i.updatedAt,
          milestone: i.milestone?.title ?? null,
          labels: i.labels.nodes.map((l) => l.name),
          assignees: i.assignees.totalCount,
          blockedBy: i.issueDependenciesSummary?.blockedBy ?? 0,
          author: i.author?.login ?? null,
          outside: isOutside(i.authorAssociation, i.author?.__typename),
        });
      }
      for (const p of r.pullRequests?.nodes ?? []) {
        prs.set(`${repo}#${p.number}`, {
          repo, number: p.number, title: p.title, url: p.url, branch: p.headRefName, draft: p.isDraft, updatedAt: p.updatedAt,
          checks: p.commits?.nodes?.[0]?.commit?.statusCheckRollup?.state ?? 'NONE',
        });
      }
    }
  }
  const advisories = (raw.advisories ?? []).map((a) => ({ repo: a.repo, id: a.ghsa_id, url: a.html_url, createdAt: a.created_at }));
  return { issues: [...issues.values()], prs: [...prs.values()], milestones: [...milestones.values()], doc, advisories };
}

/** The state of one target: pure, so tests run on fixture JSON. */
export function plan(target, raw, now = new Date()) {
  const flat = flatten({ ...raw, tracker: target.tracker });
  const { prs, milestones, doc, advisories } = flat;
  // An issue repo listed in `issueLabels` is in the queue only with that label (envisioning:
  // Hindsight's `grading` issues); its other issues are neither queue nor stray.
  const only = target.issueLabels ?? {};
  const inQueue = (i) => target.issueRepos.includes(i.repo) && (!only[i.repo] || i.labels.includes(only[i.repo]));
  // Issues on a code repo are stray: the intake moves them to the tracker (intake §3).
  const issues = flat.issues.filter(inQueue);
  const strayIssues = flat.issues.filter((i) => !target.issueRepos.includes(i.repo));
  const L = target.labels;
  const workflow = new Set(['ready-for-agent', L['needs-decision'], L['ready-for-human'], 'blocked', 'idea', 'wontfix', ...L.workflow]);
  const t = now.getTime();
  const age = (iso) => (t - Date.parse(iso)) / HOUR;

  // Milestones: one row per title, counts summed across the issue repos.
  const byTitle = new Map();
  for (const m of milestones) {
    const row = byTitle.get(m.title) ?? { title: m.title, open: 0, closed: 0, repos: [] };
    row.open += m.open;
    row.closed += m.closed;
    row.repos.push(`${m.repo}#${m.number}`);
    byTitle.set(m.title, row);
  }
  const ranks = rankMilestones([...byTitle.keys()], doc);
  const skip = target.skipMilestones.map((s) => new RegExp(s, 'i'));
  const rows = [...byTitle.values()].map((m) => {
    const r = ranks.get(m.title);
    const skipped = skip.some((re) => re.test(m.title)) ? 'later' : r.gated ? 'gated' : null;
    return { ...m, rank: r.rank, inDoc: r.inDoc, skipped };
  }).sort((a, b) => a.rank - b.rank);
  const active = rows.find((m) => !m.skipped && m.open > 0) ?? null;
  const rankOf = new Map(rows.map((m) => [m.title, m]));
  const isSecurityP1 = (i) => i.labels.includes(L.security) && i.labels.includes('priority:p1');

  const short = (i) => ({
    repo: i.repo, number: i.number, title: i.title, url: i.url, milestone: i.milestone,
    labels: i.labels, createdAt: i.createdAt, updatedAt: i.updatedAt,
    ...(i.outside ? { outside: true, author: i.author } : {}),
  });

  // §7 candidates.
  const ready = issues.filter((i) => i.labels.includes('ready-for-agent') && !i.labels.some((l) => STAGE.includes(l)) && i.assignees === 0 && i.blockedBy === 0);
  const first = new Set(target.first);
  // A track issue (§11) is pickable without a milestone: the track rule is its rank.
  const pickable = ready.filter((i) => {
    const m = i.milestone ? rankOf.get(i.milestone) : null;
    return (m && !m.skipped) || isSecurityP1(i) || i.labels.some((l) => first.has(l));
  });
  const recent = pickable.filter((i) => age(i.updatedAt) < 2);
  const issueRepoRank = (repo) => target.issueRepos.indexOf(repo);
  const candidates = pickable.filter((i) => age(i.updatedAt) >= 2).map((i) => ({
    ...short(i),
    priority: priority(i.labels),
    model: tier(i.labels),
    toolchain: toolchain(i, target.toolchains),
    track: i.labels.some((l) => first.has(l)),
    milestoneRank: i.milestone ? (rankOf.get(i.milestone)?.rank ?? Infinity) : Infinity,
  })).sort((a, b) =>
    Number(b.track) - Number(a.track)
    || a.milestoneRank - b.milestoneRank
    || issueRepoRank(a.repo) - issueRepoRank(b.repo)
    || a.priority - b.priority
    || TOOLCHAIN_ORDER.indexOf(a.toolchain) - TOOLCHAIN_ORDER.indexOf(b.toolchain)
    || a.createdAt.localeCompare(b.createdAt));

  // §6 triage: no workflow label (needs-triage counts as none).
  const triage = issues.filter((i) => !i.labels.some((l) => workflow.has(l)) && !i.labels.some((l) => STAGE.includes(l)))
    .map((i) => ({ ...short(i), noMilestone: !i.milestone, inActive: i.milestone === active?.title }))
    .sort((a, b) => Number(b.noMilestone) - Number(a.noMilestone) || Number(b.inActive) - Number(a.inActive) || a.createdAt.localeCompare(b.createdAt));
  triage.forEach((i, n) => { i.take = n < 5; });

  const mzList = active ? issues.filter((i) => i.milestone === active.title && (i.labels.includes(L['needs-decision']) || i.labels.includes(L['ready-for-human']))).map(short) : [];
  const review = issues.filter((i) => i.labels.includes('agent:review')).map(short);
  const failed = issues.filter((i) => i.labels.includes('agent:failed')).map(short);
  const staleBuilding = issues.filter((i) => i.labels.includes('agent:building') && age(i.updatedAt) >= 24).map(short);
  const factoryPRs = prs.filter((p) => p.branch.startsWith(target.branchPrefix)).sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const stray = strayIssues.map(short).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const intake = {
    sources: target.intake.map((x) => ({ ...x, by: x.by ?? 'run' })),
    stray,
    outside: triage.filter((i) => i.outside).length,
    security: advisories,
  };

  return {
    target: target.name,
    tracker: target.tracker,
    generatedAt: now.toISOString(),
    active: active && { title: active.title, open: active.open, closed: active.closed },
    milestones: rows,
    carryOver: {
      factoryPRs,
      redPRs: factoryPRs.filter((p) => ['FAILURE', 'ERROR'].includes(p.checks)),
      review,
      staleBuilding,
      failed,
    },
    candidates,
    recent,
    triage,
    mzList,
    intake,
    counts: {
      open: issues.length,
      candidates: candidates.length,
      recent: recent.length,
      triage: triage.length,
      mzList: mzList.length,
      factoryPRs: factoryPRs.length,
      review: review.length,
      staleBuilding: staleBuilding.length,
      failed: failed.length,
      stray: stray.length,
      security: advisories.length,
    },
  };
}

/** The §10 report headings, pre-filled with the counts from plan(). */
export function reportSkeleton(state) {
  const a = state.active;
  const c = state.counts;
  const date = state.generatedAt.slice(0, 10);
  const lines = [`# Factory report: ${state.target}, ${date}`, ''];
  const failedNote = c.failed || state.carryOver.redPRs.length
    ? `${c.failed} issues with agent:failed, ${state.carryOver.redPRs.length} red factory PRs at the start.`
    : '(Remove this section when nothing failed or was skipped.)';
  lines.push('## Failed or skipped', '', failedNote, '');
  lines.push('## Milestone', '', a ? `Active: ${a.title}. Open ${a.open}, closed ${a.closed}. mz's list: ${c.mzList}.` : 'No active milestone: every milestone is empty, Later or gated.', '');
  lines.push('## Shipped', '', `Carry-over at the start: ${c.factoryPRs} open factory PRs, ${c.review} issues in agent:review.`, '');
  lines.push('## Test by hand', '', '');
  lines.push('## Didn\'t do', '', `${c.candidates} candidates at the start, ${c.recent} held back (a person touched them in the last 2 hours), ${c.staleBuilding} stale agent:building claims.`, '');
  lines.push('## Defaults chosen', '', '');
  lines.push('## Questions queued', '', '');
  const runs = state.intake.sources.filter((x) => x.by === 'run').map((x) => x.source);
  lines.push('## Intake', '', `${c.stray} stray issues on code repos, ${state.intake.outside} untriaged from outside, ${c.security} private security reports. Sources this run reads: ${runs.length ? runs.join(', ') : 'GitHub only'}.`, '');
  lines.push('## Triaged', '', `${c.triage} untriaged at the start; this run takes up to 5.`, '');
  lines.push('## Changelog', '', '');
  return lines.join('\n');
}

const ISSUE_FIELDS = 'number title url createdAt updatedAt authorAssociation author { login __typename } milestone { title } labels(first: 30) { nodes { name } } assignees { totalCount } issueDependenciesSummary { blockedBy }';

const ISSUES_QUERY = `query($owner: String!, $name: String!, $doc: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    doc: object(expression: $doc) { ... on Blob { text } }
    milestones(first: 100, states: OPEN) { nodes { number title open: issues(states: OPEN) { totalCount } closed: issues(states: CLOSED) { totalCount } } }
    pullRequests(first: 100, states: OPEN) { nodes { number title url headRefName isDraft updatedAt commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } } }
    issues(first: 100, states: OPEN, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes { ${ISSUE_FIELDS} }
    }
  }
}`;

// A code repo: its open PRs, and its open issues, which are stray (intake §3).
const PRS_QUERY = `query($owner: String!, $name: String!, $endCursor: String) {
  repository(owner: $owner, name: $name) {
    issues(first: 100, states: OPEN) { nodes { ${ISSUE_FIELDS} } }
    pullRequests(first: 100, states: OPEN, after: $endCursor) {
      pageInfo { hasNextPage endCursor }
      nodes { number title url headRefName isDraft updatedAt commits(last: 1) { nodes { commit { statusCheckRollup { state } } } } }
    }
  }
}`;

function graphql(repo, query, vars) {
  const [owner, name] = repo.split('/');
  const args = ['api', 'graphql', '--paginate', '--slurp', '-f', `query=${query}`, '-f', `owner=${owner}`, '-f', `name=${name}`];
  for (const [k, v] of Object.entries(vars)) args.push('-f', `${k}=${v}`);
  return JSON.parse(execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
}

/** The raw data: one paginated GraphQL call per repo. */
export function fetchRaw(target) {
  const repos = [];
  for (const repo of target.issueRepos) {
    const doc = `HEAD:${repo === target.tracker && target.milestonesDoc ? target.milestonesDoc : '.no-doc'}`;
    repos.push({ repo, pages: graphql(repo, ISSUES_QUERY, { doc }) });
  }
  for (const repo of target.codeRepos.filter((r) => !target.issueRepos.includes(r))) {
    repos.push({ repo, pages: graphql(repo, PRS_QUERY, {}) });
  }
  return { repos, advisories: [...new Set([...target.issueRepos, ...target.codeRepos])].flatMap(advisoriesOf) };
}

/** Private vulnerability reports that wait for triage. Needs admin; a repo that refuses gives none. */
function advisoriesOf(repo) {
  try {
    const out = execFileSync('gh', ['api', `repos/${repo}/security-advisories?state=triage&per_page=100`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return JSON.parse(out).map((a) => ({ repo, ghsa_id: a.ghsa_id, html_url: a.html_url, created_at: a.created_at }));
  } catch {
    return [];
  }
}

function main(argv) {
  const name = argv[0];
  if (!name || name.startsWith('--')) {
    console.error('usage: factory-state.mjs <target> [--report-skeleton] [--save <file>] [--fixture <file>]');
    process.exit(2);
  }
  const target = readTarget(readFileSync(join(ROOT, 'targets', `${name}.md`), 'utf8'), name);
  const opt = (flag) => (argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : undefined);
  const fixture = opt('--fixture');
  const raw = fixture ? JSON.parse(readFileSync(fixture, 'utf8')) : fetchRaw(target);
  const save = opt('--save');
  if (save) writeFileSync(save, `${JSON.stringify(raw)}\n`);
  const now = opt('--now') ? new Date(opt('--now')) : new Date();
  const state = plan(target, raw, now);
  if (argv.includes('--report-skeleton') && process.env.CLAUDE_CODE_SESSION_ID && !argv.includes('--fixture')) {
    // Every run makes the skeleton (RUN.md step 4.7), so every run is guarded.
    try { register(name, process.env.CLAUDE_CODE_SESSION_ID); } catch (err) { console.error(`run-guard: ${err.message}`); }
  }
  console.log(argv.includes('--report-skeleton') ? reportSkeleton(state) : JSON.stringify(state, null, 2));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
