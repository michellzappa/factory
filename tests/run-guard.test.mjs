import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { claimOf, decide, extend, gateProblem, issueUsage, mzMessages, tierOf, usageOf, waits } from '../tools/run-guard.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const harness = JSON.parse(readFileSync(join(ROOT, 'ops/harnesses.json'), 'utf8')).claude;
const now = new Date('2026-12-24T22:00:00Z');
const state = (o = {}) => ({
  session: 's', target: 'starlings', startedAt: '2026-12-24T21:00:00Z', budgetAt: '2026-12-24T21:00:00Z',
  budget: { tokens: 50e6, issues: 2, hours: 3 }, limit: { tokens: 50e6, issues: 2, until: '2026-12-25T00:00:00.000Z' },
  claimed: [], gates: {}, extensions: [], ...o,
});
const agent = (description, tokens = 1e6, turns = 10, model = 'claude-sonnet-5-5') => ({ id: 'a', description, tokens, turns, model });
const ctx = (o = {}) => ({
  state: state(o.state), harness, now: o.now ?? now,
  usage: () => ({ tokens: o.tokens ?? 0, agents: o.agents ?? [], known: true }),
  agentUsage: () => o.own ?? { tokens: 0, turns: 0, model: 'claude-sonnet-5-5' },
  gateProblem: () => o.gate ?? null,
  issueTier: () => o.tier ?? 'deep',
});
const start = (description, o, model = 'sonnet', subagent_type = /review/.test(description) ? 'factory-review' : 'factory-build') => decide({ tool_name: 'Agent', tool_input: { description, model, subagent_type } }, ctx(o));
const bash = (command, o, extra = {}) => decide({ tool_name: 'Bash', tool_input: { command, ...extra }, ...(o?.sub ? { agent_id: 'a' } : {}) }, ctx(o));

test('budget: past the tokens or the hours no new issue starts, work in flight goes on', () => {
  assert.equal(start('#1 build', {}), null);
  assert.match(start('#2 build', { tokens: 51e6, agents: [agent('#1 build')] }), /51M tokens, limit 50M/);
  assert.equal(start('#1 fix the findings', { tokens: 51e6, agents: [agent('#1 build')] }), null);
  assert.match(start('Triage five issues', { tokens: 51e6 }), /Budget reached/);
  assert.match(start('#2 build', { now: new Date('2026-12-25T01:00:00Z') }), /time budget ended/);
});

test('budget: the number of issues, from claims and from sessions', () => {
  assert.match(start('#3 build', { state: { claimed: [1] }, agents: [agent('#2 build')] }), /2 issues started, limit 2/);
  assert.match(bash('gh issue edit 3 -R a/b --add-label agent:building', { state: { claimed: [1, 2] } }), /Budget reached/);
  assert.equal(bash('gh issue edit 2 -R a/b --add-label agent:building', { state: { claimed: [1, 2] } }), null);
  assert.equal(claimOf('gh issue edit 3 --remove-label agent:building'), null);
});

test('a separate session names its issue', () => {
  assert.match(start('Build the chime', {}), /issue number/);
  assert.equal(start('Triage five issues', {}), null);
});

test('an issue stops at the limit of its tier, reviews not counted', () => {
  const agents = [agent('#1 build', 9e6), agent('#1 fix', 2e6), agent('#1 review', 30e6)];
  assert.equal(issueUsage(1, { agents }).tokens, 11e6);
  assert.match(start('#1 fix again', { agents }), /reached its limit: 11M/);
  assert.equal(start('#1 fix again', { agents }, 'opus'), null);
  assert.equal(issueUsage(1, { agents: [agent('#1 #2 build', 8e6)] }).tokens, 4e6);
});

test('the lightest model and the lean session', () => {
  assert.match(start('#1 fix the layout', { tier: 'small' }, 'opus'), /Too heavy: the issue is small tier, so use haiku/);
  assert.match(start('#1 fix the layout', { tier: 'small' }), /use haiku/);
  assert.equal(start('#1 fix the layout', { tier: 'small' }, 'haiku'), null);
  assert.match(start('#1 build', { tier: 'standard' }, 'opus'), /use sonnet/);
  assert.match(start('#1 build', {}, 'sonnet', 'general-purpose'), /lean session type "factory-build"/);
  assert.match(start('#1 build', {}, ''), /Name the model/);
  assert.match(start('#1 review', { agents: [agent('#1 build', 1, 1, 'claude-haiku-5-5')] }, 'opus'), /review with sonnet at most/);
  assert.equal(start('#1 review', { agents: [agent('#1 build')] }, 'opus'), null);
  assert.equal(start('Triage five issues', {}, 'opus'), null);
  assert.deepEqual([tierOf(['bug', 'model:small']), tierOf(['bug'])], ['small', 'standard']);
});

test('a build session at its limit can only save its work', () => {
  const o = { sub: true, own: { tokens: 10e6, turns: 5, model: 'claude-sonnet-5-5' } };
  assert.match(bash('pnpm test', o), /reached its limit/);
  assert.equal(bash('cd /w && git add a.ts && git commit -m "wip"', o), null);
  assert.match(bash('git status; pnpm test', o), /reached its limit/);
  assert.match(bash('git commit -m "$(pnpm test)"', o), /reached its limit/);
  assert.match(bash('git push', o), /reached its limit/);
});

test('a build session never waits, the run session can', () => {
  const poll = 'for i in $(seq 1 19); do grep -q EXIT log && break; sleep 30; done';
  for (const c of [poll, 'sleep 580; tail log', "nohup sh -c 'pnpm verify' &", 'node tools/pr-checks.mjs a/b 1 --watch']) {
    assert.match(bash(c, { sub: true }), /never waits/, c);
    assert.equal(bash(c, {}), null, c);
  }
  assert.ok(waits({ command: 'pnpm verify', run_in_background: true }));
  assert.ok(waits({ command: 'pnpm verify', timeout: 600000 }));
  assert.equal(waits({ command: 'pnpm test && sleep 5', timeout: 240000 }), null);
  assert.match(decide({ tool_name: 'Monitor', tool_input: {}, agent_id: 'a' }, ctx()), /never waits/);
});

test('a raw merge is refused, the merge tool is not', () => {
  assert.match(bash('gh pr merge 1 -R a/b --squash', {}), /merge\.mjs/);
  assert.match(bash('gh api -X PUT repos/a/b/pulls/1/merge', {}), /merge\.mjs/);
  assert.equal(bash('node ~/Dev/factory/tools/merge.mjs a/b 1', {}), null);
});

test('a review needs a green gate on the commit', () => {
  assert.match(start('#1 review', { gate: 'its last gate failed' }), /No review of #1 yet/);
  assert.equal(start('#1 review', {}), null);
  const dir = mkdtempSync(join(tmpdir(), 'guard-'));
  const git = (...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8' }).trim();
  const commit = (f, t) => { writeFileSync(join(dir, f), t); git('add', f); git('commit', '-qm', f); return git('rev-parse', 'HEAD'); };
  git('init', '-q');
  const rec = { ok: true, dir, head: commit('a.swift', '1') };
  assert.equal(gateProblem(rec), null);
  commit('b.md', '1');
  assert.equal(gateProblem(rec), null);
  commit('a.swift', '2');
  assert.match(gateProblem(rec), /changed after/);
  assert.match(gateProblem({ ...rec, ok: false }), /failed/);
  assert.match(gateProblem(undefined), /no gate/);
});

test('usage: one message counts once, cache reads included', () => {
  const line = (id, out, at = '2026-12-24T21:30:00Z') => JSON.stringify({ type: 'assistant', timestamp: at, message: { id, model: 'm', usage: { input_tokens: 1, cache_read_input_tokens: 100, output_tokens: out } } });
  const u = usageOf([line('a', 1), line('a', 9), line('b', 1), line('old', 1, '2026-12-24T20:00:00Z')].join('\n'), '2026-12-24T21:00:00Z');
  assert.deepEqual(u, { tokens: 110 + 102, turns: 2, model: 'm' });
});

test('extend: one message from mz buys one budget from now', () => {
  const user = (text, at, o = {}) => JSON.stringify({ type: 'user', timestamp: at, message: { content: text }, ...o });
  const messages = mzMessages([
    user('ok code away on all bugs', '2026-12-24T21:50:00Z'),
    user('<task-notification> go on', '2026-12-24T21:51:00Z'),
    user('[T3 Code: the agent sent this] go on', '2026-12-24T21:52:00Z'),
    user('go on', '2026-12-24T21:53:00Z', { isMeta: true }),
    JSON.stringify({ type: 'user', timestamp: '2026-12-24T21:54:00Z', message: { content: [{ type: 'tool_result', content: 'go on' }] } }),
  ].join('\n'));
  assert.equal(messages.length, 1);
  const next = extend(state(), 'Code away on all', messages, { tokens: 60e6, issues: 2 }, now);
  assert.deepEqual(next.limit, { tokens: 110e6, issues: 4, until: '2026-12-25T01:00:00.000Z' });
  assert.throws(() => extend(next, 'code away', messages, { tokens: 1, issues: 1 }, now), /no message/);
  assert.throws(() => extend(state(), 'go on', messages, { tokens: 1, issues: 1 }, now), /no message/);
});

test('the hook: silent outside a run, a refusal in a run, closed on an error', () => {
  const runs = mkdtempSync(join(tmpdir(), 'guard-runs-'));
  const dir = mkdtempSync(join(tmpdir(), 'guard-tx-'));
  const transcript = join(dir, 's1.jsonl');
  writeFileSync(transcript, '');
  mkdirSync(join(dir, 's1', 'subagents'), { recursive: true });
  const env = { ...process.env, FACTORY_RUNS: runs };
  const hook = (session_id, tool_name, tool_input) => spawnSync(join(ROOT, 'tools/guard-hook.sh'), { env, encoding: 'utf8', input: JSON.stringify({ session_id, transcript_path: transcript, tool_name, tool_input }) });
  const merge = { command: 'gh pr merge 1' };
  const outside = hook('other', 'Bash', merge);
  assert.deepEqual([outside.status, outside.stdout], [0, '']);
  execFileSync('node', [join(ROOT, 'tools/run-guard.mjs'), 'start', 'starlings', '--session', 's1'], { env });
  assert.equal(JSON.parse(hook('s1', 'Bash', merge).stdout).hookSpecificOutput.permissionDecision, 'deny');
  assert.equal(hook('s1', 'Bash', { command: 'ls' }).stdout, '');
  hook('s1', 'Bash', { command: 'gh issue edit 7 -R a/b --add-label agent:building' });
  assert.deepEqual(JSON.parse(readFileSync(join(runs, 's1.json'), 'utf8')).claimed, [7]);
  writeFileSync(join(runs, 's1.json'), '{');
  assert.match(hook('s1', 'Agent', { description: '#1 build' }).stdout, /cannot check/);
});
