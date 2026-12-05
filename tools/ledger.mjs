// The run ledger: one JSON line per issue attempt, so we can see what each
// model tier buys (standards/factory.md §8 "Ledger", §4 review step 5).
//
// The ledger lives on mz-mini in ~/.factory/ledger/<target>.jsonl, not in
// this public repo. Set FACTORY_LEDGER to use another folder (tests do).
// A run on another machine pipes the line through ssh (`-` reads stdin):
//   echo '<json>' | ssh mz-mini /opt/homebrew/bin/node Dev/factory/tools/ledger.mjs append -
//
// Usage: node tools/ledger.mjs append '<json line>'|-   check one line and append it
//        node tools/ledger.mjs report [target] [--since YYYY-MM-DD] [--json]
//                                                      per tier: merge rate first try,
//                                                      escalation rate, tokens per merged issue
//        node tools/ledger.mjs report [target] --reviews   per reviewer model: reviews, pass
//                                                      rate, fail rate by round, findings
//
// A review line (source "review", tools/review.mjs) has the reviewer's
// harness, model and tier, the author's harness and model, the outcome
// pass or fail, the round (1 or 2), the PR number and the findings count.
// Node built-ins only.

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const TIERS = ['small', 'standard', 'deep'];
export const OUTCOMES = ['merged', 'review', 'failed', 'escalated', 'needs-decision', 'pass', 'fail'];
export const SOURCES = ['run', 'eval', 'review'];
export const dir = () => process.env.FACTORY_LEDGER || join(homedir(), '.factory', 'ledger');

const COUNT = ['tokensIn', 'tokensOut', 'tokens', 'turns', 'gateAttempts', 'wallSeconds', 'findings'];

/**
 * The problems of one ledger line; [] when it is valid. Only numbers, tiers
 * and outcomes: never an issue title or body (the targets include private
 * repos).
 */
export function lineProblems(e) {
  const p = [];
  if (typeof e !== 'object' || e === null || Array.isArray(e)) return ['not a JSON object'];
  const known = new Set(['date', 'source', 'target', 'repo', 'issue', 'tier', 'harness', 'model', 'outcome', 'case', 'pr', 'round', 'authorHarness', 'authorModel', ...COUNT]);
  for (const k of Object.keys(e)) if (!known.has(k)) p.push(`unknown field ${k}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? '')) p.push('date must be YYYY-MM-DD');
  if (!SOURCES.includes(e.source ?? 'run')) p.push(`source must be one of ${SOURCES.join(', ')}`);
  if (!/^[a-z0-9-]+$/.test(e.target ?? '')) p.push('target must be a target name');
  if (e.repo != null && !/^[\w.-]+\/[\w.-]+$/.test(e.repo)) p.push('repo must be owner/name');
  if (!Number.isInteger(e.issue) || e.issue < 1) p.push('issue must be a number');
  if (!TIERS.includes(e.tier)) p.push(`tier must be one of ${TIERS.join(', ')}`);
  if (e.harness != null && !/^[a-z0-9-]+$/.test(e.harness)) p.push('harness must be a name in ops/harnesses.json');
  if (e.model != null && !/^[\w.:/-]+$/.test(e.model)) p.push('model must be a model id');
  if (!OUTCOMES.includes(e.outcome)) p.push(`outcome must be one of ${OUTCOMES.join(', ')}`);
  if (e.case != null && !/^[\w.-]+$/.test(e.case)) p.push('case must be a case id');
  if (e.pr != null && !(Number.isInteger(e.pr) && e.pr > 0)) p.push('pr must be a number');
  if (e.round != null && ![1, 2].includes(e.round)) p.push('round must be 1 or 2');
  if (e.authorHarness != null && !/^[a-z0-9-]+$/.test(e.authorHarness)) p.push('authorHarness must be a name in ops/harnesses.json');
  if (e.authorModel != null && !/^[\w.:/-]+$/.test(e.authorModel)) p.push('authorModel must be a model id');
  if (e.source === 'review') {
    if (!['pass', 'fail'].includes(e.outcome)) p.push('a review outcome must be pass or fail');
    if (e.round == null || e.pr == null || !e.harness || !e.model) p.push('a review line needs pr, round, harness and model');
  }
  for (const k of COUNT) if (e[k] != null && !(Number.isFinite(e[k]) && e[k] >= 0)) p.push(`${k} must be a number`);
  return p;
}

export function append(entry, folder = dir()) {
  const problems = lineProblems(entry);
  if (problems.length) throw new Error(`ledger: ${problems.join('; ')}`);
  mkdirSync(folder, { recursive: true });
  appendFileSync(join(folder, `${entry.target}.jsonl`), `${JSON.stringify(entry)}\n`);
}

export function read(folder = dir(), target) {
  if (!existsSync(folder)) return [];
  const files = readdirSync(folder).filter((f) => f.endsWith('.jsonl') && (!target || f === `${target}.jsonl`));
  return files.flatMap((f) => readFileSync(join(folder, f), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
}

const tokensOf = (e) => e.tokens ?? ((e.tokensIn ?? 0) + (e.tokensOut ?? 0) || null);

/**
 * Per tier. A line is one attempt of one issue on one tier.
 * - mergedFirstTry: merged with gateAttempts <= 1, over the attempts that
 *   ended (merged, failed, escalated).
 * - escalationRate: escalated over the attempts that ended.
 * - tokensPerMerged: the tokens of every attempt of the issues that merged
 *   on this tier (escalated lower-tier attempts included), over the merged
 *   issues. Null when no line carries tokens.
 */
export function summarize(entries, { since, source = 'run' } = {}) {
  const rows = entries.filter((e) => (e.source ?? 'run') === source && (!since || e.date >= since));
  const key = (e) => `${e.target}:${e.repo ?? ''}#${e.issue}`;
  const byIssue = new Map();
  for (const e of rows) byIssue.set(key(e), [...(byIssue.get(key(e)) ?? []), e]);
  return TIERS.map((tier) => {
    const at = rows.filter((e) => e.tier === tier);
    const ended = at.filter((e) => ['merged', 'failed', 'escalated', 'pass', 'fail'].includes(e.outcome));
    const merged = at.filter((e) => e.outcome === 'merged' || e.outcome === 'pass');
    const first = merged.filter((e) => (e.gateAttempts ?? 1) <= 1);
    const escalated = at.filter((e) => e.outcome === 'escalated');
    let tokens = 0;
    let withTokens = 0;
    for (const m of merged) {
      const all = byIssue.get(key(m)).map(tokensOf).filter((t) => t != null);
      if (all.length) { tokens += all.reduce((a, b) => a + b, 0); withTokens += 1; }
    }
    const rate = (n) => (ended.length ? n / ended.length : null);
    return {
      tier,
      attempts: at.length,
      merged: merged.length,
      mergedFirstTry: rate(first.length),
      escalationRate: rate(escalated.length),
      tokensPerMerged: withTokens ? Math.round(tokens / withTokens) : null,
      other: at.length - ended.length,
    };
  });
}

/** Per reviewer harness and model: reviews, passes, fails in round 1 and 2, findings per fail. */
export function summarizeReviews(entries, { since } = {}) {
  const rows = entries.filter((e) => e.source === 'review' && (!since || e.date >= since));
  const by = new Map();
  for (const e of rows) {
    const k = `${e.harness} ${e.model}`;
    const r = by.get(k) ?? { reviewer: k, reviews: 0, pass: 0, failRound1: 0, failRound2: 0, findings: 0 };
    r.reviews += 1;
    if (e.outcome === 'pass') r.pass += 1;
    else { r[e.round === 2 ? 'failRound2' : 'failRound1'] += 1; r.findings += e.findings ?? 0; }
    by.set(k, r);
  }
  return [...by.values()].map((r) => ({ ...r, passRate: r.reviews ? r.pass / r.reviews : null, findingsPerFail: r.reviews - r.pass ? r.findings / (r.reviews - r.pass) : null }));
}

export function renderReviews(rows) {
  const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
  return [
    '| Reviewer | Reviews | Pass | Fail round 1 | Fail round 2 | Findings per fail |',
    '|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.reviewer} | ${r.reviews} | ${pct(r.passRate)} | ${r.failRound1} | ${r.failRound2} | ${r.findingsPerFail == null ? '—' : r.findingsPerFail.toFixed(1)} |`),
  ].join('\n');
}

export function render(summary) {
  const pct = (x) => (x == null ? '—' : `${Math.round(x * 100)}%`);
  const num = (x) => (x == null ? '—' : x.toLocaleString('en-US'));
  return [
    '| Tier | Attempts | Merged | Merged first try | Escalated | Tokens per merged issue | Open or waiting |',
    '|---|---|---|---|---|---|---|',
    ...summary.map((s) => `| ${s.tier} | ${s.attempts} | ${s.merged} | ${pct(s.mergedFirstTry)} | ${pct(s.escalationRate)} | ${num(s.tokensPerMerged)} | ${s.other} |`),
  ].join('\n');
}

function main(argv) {
  const [cmd, ...rest] = argv;
  if (cmd === 'append') {
    try {
      const text = rest[0] === '-' ? readFileSync(0, 'utf8') : rest[0] ?? '';
      append(JSON.parse(text));
    } catch (err) {
      console.error(err.message);
      process.exit(1);
    }
    return;
  }
  if (cmd === 'report') {
    const target = rest[0] && !rest[0].startsWith('--') ? rest[0] : undefined;
    const since = rest.includes('--since') ? rest[rest.indexOf('--since') + 1] : undefined;
    if (rest.includes('--reviews')) {
      const rows = summarizeReviews(read(dir(), target), { since });
      console.log(rest.includes('--json') ? JSON.stringify(rows, null, 2) : renderReviews(rows));
      return;
    }
    const source = rest.includes('--evals') ? 'eval' : 'run';
    const summary = summarize(read(dir(), target), { since, source });
    console.log(rest.includes('--json') ? JSON.stringify(summary, null, 2) : render(summary));
    return;
  }
  console.error("usage: ledger.mjs append '<json>' | report [target] [--since YYYY-MM-DD] [--evals | --reviews] [--json]");
  process.exit(2);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
