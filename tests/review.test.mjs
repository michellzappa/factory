import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineProblems, summarizeReviews } from '../tools/ledger.mjs';
import { loadHarnesses } from '../tools/factory-cron.mjs';
import { commentBody, ledgerLine, MARK, packet, parseVerdict, pickReviewer, reviewArgs, roundOf, runs } from '../tools/review.mjs';

const harnesses = loadHarnesses();

test('pickReviewer: a private target gets an Anthropic model, never MiniMax', () => {
  const r = pickReviewer({ author: { harness: 'pi', model: 'minimax/MiniMax-M4' }, isPublic: false, harnesses });
  assert.equal(harnesses[r.harness].provider, 'anthropic');
  assert.equal(r.tier, 'deep');
  for (const model of Object.values(harnesses.claude.tiers)) {
    const x = pickReviewer({ author: { harness: 'claude', model }, isPublic: false, harnesses });
    assert.equal(harnesses[x.harness].provider, 'anthropic');
    assert.notEqual(x.model, model);
  }
});

test('pickReviewer: a public target prefers another provider on the deep tier', () => {
  const r = pickReviewer({ author: { harness: 'claude', model: harnesses.claude.tiers.standard }, isPublic: true, harnesses });
  assert.equal(r.harness, 'pi');
  assert.equal(r.model, harnesses.pi.tiers.deep);
  const back = pickReviewer({ author: { harness: 'pi', model: harnesses.pi.tiers.standard }, isPublic: true, harnesses });
  assert.equal(back.harness, 'claude');
});

test('pickReviewer: the author model on deep falls back to the standard tier; unverified harnesses never review', () => {
  const only = { claude: harnesses.claude, codex: { ...harnesses.codex, provider: 'anthropic' } };
  const r = pickReviewer({ author: { harness: 'claude', model: harnesses.claude.tiers.deep }, isPublic: false, harnesses: only });
  assert.deepEqual(r, { harness: 'claude', tier: 'standard', model: harnesses.claude.tiers.standard });
  assert.equal(pickReviewer({ author: { harness: 'claude', model: 'x' }, isPublic: false, harnesses: { pi: harnesses.pi } }), null);
});

test('every harness has reviewArgs with {prompt} and {model}', () => {
  for (const [n, h] of Object.entries(harnesses)) {
    if (n.startsWith('_')) continue;
    assert.ok(h.reviewArgs.includes('{prompt}') && h.reviewArgs.some((a) => a.includes('{model}')), n);
  }
  assert.ok(reviewArgs(harnesses.claude, 'm', 'go').includes('go'));
});

test('parseVerdict: pass, fail with findings, no verdict', () => {
  assert.deepEqual(parseVerdict('VERDICT: pass\n'), { verdict: 'pass', findings: [] });
  const f = parseVerdict('Some text\nVERDICT: fail\n- a.ts:3: no test\n- b.md:1: stale doc\nnoise');
  assert.equal(f.verdict, 'fail');
  assert.deepEqual(f.findings, ['a.ts:3: no test', 'b.md:1: stale doc']);
  assert.equal(parseVerdict('looks fine').verdict, null);
});

test('roundOf and commentBody: the second fail says agent:failed', () => {
  const reviewer = { harness: 'claude', model: 'm', tier: 'deep' };
  const first = commentBody({ verdict: 'fail', findings: ['x'], reviewer, round: 1 });
  assert.ok(first.startsWith(MARK));
  assert.equal(roundOf([first, 'a human comment']), 2);
  assert.match(commentBody({ verdict: 'fail', findings: ['x'], reviewer, round: 2 }), /agent:failed/);
  assert.match(commentBody({ verdict: 'pass', findings: [], reviewer, round: 1 }), /review: pass/);
});

test('packet holds the spec, AGENTS.md and the diff only', () => {
  const p = packet({ repo: 'o/r', pr: 1, issue: 'o/r#2', spec: 'Do X', agents: 'Rules', diff: 'diff --git a/x b/x' });
  assert.match(p, /Do X[\s\S]*Rules[\s\S]*diff --git/);
});

test('ledger: a review line is valid, a bad one is refused, the summary counts rounds', () => {
  const l = ledgerLine({ date: '2026-12-06', target: 'headroom', repo: 'michellzappa/headroom', issue: 5, pr: 9, reviewer: { harness: 'pi', model: 'minimax/MiniMax-M4:high', tier: 'deep' }, author: { harness: 'claude', model: 'sonnet' }, verdict: 'fail', round: 1, findings: ['a', 'b'] });
  assert.deepEqual(lineProblems(l), []);
  assert.match(lineProblems({ ...l, outcome: 'merged' }).join(), /pass or fail/);
  assert.match(lineProblems({ ...l, round: 3 }).join(), /round/);
  assert.match(lineProblems({ ...l, body: 'text' }).join(), /unknown field body/);
  const rows = summarizeReviews([l, { ...l, round: 2, outcome: 'pass', findings: 0 }]);
  assert.equal(rows[0].reviews, 2);
  assert.equal(rows[0].failRound1, 1);
  assert.equal(rows[0].findingsPerFail, 2);
});

test('pickReviewer: a harness that does not run on this machine is skipped (factory#179)', () => {
  const author = { harness: 'claude', model: harnesses.claude.tiers.standard };
  const r = pickReviewer({ author, isPublic: true, harnesses, usable: (n) => n !== 'pi' });
  assert.equal(r.harness, 'claude');
  assert.equal(r.tier, 'deep');
  assert.equal(pickReviewer({ author, isPublic: true, harnesses, usable: () => false }), null);
});

test('runs: a missing binary or a shim that exits non-zero does not count', () => {
  assert.equal(runs({ found: false, path: 'x' }), false);
  assert.equal(runs({ found: true, path: 'x' }, () => ({ status: 127 })), false);
  assert.equal(runs({ found: true, path: 'x' }, () => ({ status: 0 })), true);
});
