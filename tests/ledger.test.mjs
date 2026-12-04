import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { append, lineProblems, read, render, summarize } from '../tools/ledger.mjs';

const line = (o) => ({ date: '2026-12-03', target: 'septena', repo: 'septena/septena', issue: 1, tier: 'small', outcome: 'merged', ...o });

test('lineProblems: a good line, then each bad field, and no titles', () => {
  assert.deepEqual(lineProblems(line({ tokens: 1200, turns: 9, gateAttempts: 1 })), []);
  assert.match(lineProblems(line({ tier: 'huge' }))[0], /tier/);
  assert.match(lineProblems(line({ outcome: 'done' }))[0], /outcome/);
  assert.match(lineProblems(line({ issue: '1' }))[0], /issue/);
  assert.match(lineProblems(line({ title: 'Secret plan' }))[0], /unknown field title/);
  assert.match(lineProblems(line({ tokens: -1 }))[0], /tokens/);
  assert.deepEqual(lineProblems([]), ['not a JSON object']);
});

test('append writes one line per call to <target>.jsonl and refuses a bad line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  append(line({}), dir);
  append(line({ issue: 2 }), dir);
  assert.equal(readFileSync(join(dir, 'septena.jsonl'), 'utf8').trim().split('\n').length, 2);
  assert.throws(() => append(line({ tier: 'x' }), dir), /tier/);
  assert.equal(read(dir).length, 2);
  assert.equal(read(dir, 'bipe').length, 0);
});

test('summarize: merge rate first try, escalation rate, tokens per merged issue', () => {
  const entries = [
    line({ issue: 1, tier: 'small', outcome: 'merged', gateAttempts: 1, tokens: 1000 }),
    line({ issue: 2, tier: 'small', outcome: 'merged', gateAttempts: 2, tokens: 3000 }),
    line({ issue: 3, tier: 'small', outcome: 'escalated', gateAttempts: 2, tokens: 4000 }),
    line({ issue: 3, tier: 'standard', outcome: 'merged', gateAttempts: 1, tokensIn: 5000, tokensOut: 1000 }),
    line({ issue: 4, tier: 'standard', outcome: 'review' }),
    line({ issue: 5, tier: 'deep', outcome: 'merged', source: 'eval' }),
    line({ issue: 6, tier: 'deep', outcome: 'failed', date: '2026-11-01' }),
  ];
  const [small, standard, deep] = summarize(entries);
  assert.deepEqual(small, { tier: 'small', attempts: 3, merged: 2, mergedFirstTry: 1 / 3, escalationRate: 1 / 3, tokensPerMerged: 2000, other: 0 });
  // Issue 3 cost 4000 on small and 6000 on standard: both count for standard.
  assert.equal(standard.tokensPerMerged, 10000);
  assert.equal(standard.other, 1);
  assert.equal(deep.attempts, 1);
  assert.equal(summarize(entries, { since: '2026-12-01' })[2].attempts, 0);
  assert.equal(summarize(entries, { source: 'eval' })[2].merged, 1);
  const table = render(summarize(entries));
  assert.match(table, /\| small \| 3 \| 2 \| 33% \| 33% \| 2,000 \| 0 \|/);
  assert.match(table, /\| deep \| 1 \| 0 \| 0% \| 0% \| — \| 0 \|/);
});

test('the CLI appends and reports from FACTORY_LEDGER', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-'));
  const env = { ...process.env, FACTORY_LEDGER: dir };
  const run = (...a) => spawnSync(process.execPath, ['tools/ledger.mjs', ...a], { encoding: 'utf8', env });
  assert.equal(run('append', JSON.stringify(line({ tokens: 10 }))).status, 0);
  assert.equal(run('append', '{"target":"x"}').status, 1);
  const r = run('report', 'septena');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /\| small \| 1 \| 1 \| 100% \| 0% \| 10 \| 0 \|/);
});

test('lineProblems: harness and a provider/model:level id are valid', () => {
  assert.deepEqual(lineProblems({ date: '2026-12-04', target: 'headroom', issue: 3, tier: 'deep', harness: 'pi', model: 'minimax/MiniMax-M4:high', outcome: 'merged' }), []);
  assert.match(lineProblems({ date: '2026-12-04', target: 'headroom', issue: 3, tier: 'deep', harness: 'Pi X', outcome: 'merged' })[0], /harness/);
});
