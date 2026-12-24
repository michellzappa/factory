import { test } from 'node:test';
import assert from 'node:assert/strict';
import { covers, lastReview, problems } from '../tools/merge.mjs';
import { commentBody } from '../tools/review.mjs';

const reviewer = { harness: 'claude', model: 'opus', tier: 'deep' };
const body = (verdict) => commentBody({ verdict, findings: [], reviewer, round: 1 });
const ok = { state: 'OPEN', isDraft: false, head: 'h', checksSha: 'h', checks: 'SUCCESS', noCi: false, review: { verdict: 'pass', sha: 'h' }, commits: [], risk: 'low', mediumOk: false, mzYes: null, revert: false };

test('a green, reviewed, low-risk PR merges', () => assert.deepEqual(problems(ok), []));

test('a red, pending or missing check is always refused, also with a yes from mz', () => {
  for (const mzYes of [null, 'yes merge it']) {
    for (const checks of ['FAILURE', 'ERROR', 'PENDING', null]) assert.equal(problems({ ...ok, checks, mzYes }).length, 1, `${checks}`);
  }
  assert.deepEqual(problems({ ...ok, checks: null, noCi: true }), []);
});

test('a failed, missing or old review is refused', () => {
  assert.match(problems({ ...ok, review: { verdict: 'fail', sha: 'h' } })[0], /failed/);
  assert.match(problems({ ...ok, review: null })[0], /no independent review/);
  assert.match(problems({ ...ok, review: { verdict: 'pass', sha: 'old' } })[0], /older/);
  assert.deepEqual(problems({ ...ok, review: { verdict: 'fail', sha: 'h' }, mzYes: 'merge both' }), []);
});

test('the risk decides who merges', () => {
  assert.match(problems({ ...ok, risk: 'high' })[0], /high risk/);
  assert.match(problems({ ...ok, risk: 'medium' })[0], /medium risk/);
  assert.deepEqual(problems({ ...ok, risk: 'medium', mediumOk: true }), []);
  assert.deepEqual(problems({ ...ok, risk: 'high', mzYes: 'yes' }), []);
});

test('a revert needs green checks only', () => {
  assert.deepEqual(problems({ ...ok, review: null, risk: 'high', revert: true }), []);
  assert.equal(problems({ ...ok, checks: 'FAILURE', revert: true }).length, 1);
});

test('a closed PR, a draft or a moved head is refused', () => {
  assert.equal(problems({ ...ok, state: 'MERGED' }).length, 1);
  assert.equal(problems({ ...ok, isDraft: true }).length, 1);
  assert.equal(problems({ ...ok, checksSha: 'x' }).length, 1);
});

test('the last review counts, and it covers later merge commits only', () => {
  assert.deepEqual(lastReview([{ body: body('fail'), commit_id: 'a' }, { body: body('pass'), commit_id: 'b' }, { body: 'thanks', commit_id: 'c' }]), { verdict: 'pass', sha: 'b' });
  assert.equal(lastReview([{ body: 'Independent review: pass' }]), null);
  const c = (sha, n) => ({ sha, parents: Array(n).fill({}) });
  assert.equal(covers('a', [c('a', 1), c('b', 2)], 'b'), true);
  assert.equal(covers('a', [c('a', 1), c('b', 2), c('d', 1)], 'd'), false);
});
