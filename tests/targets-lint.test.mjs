import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { agentsPointer, banned, handSteps, harnessProblems, lightProblems, LIGHT, lintTarget, readmeProblems, requiredLabels, scheduleProblems, SECTIONS } from '../tools/targets-lint.mjs';

const md = (name) => readFileSync(new URL(`../targets/${name}.md`, import.meta.url), 'utf8');
const names = readdirSync(new URL('../targets/', import.meta.url)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));

test('every target playbook passes the lint', () => {
  for (const n of names) assert.deepEqual(lintTarget(n, md(n)), [], n);
});

test('lintTarget: a missing section, a missing field, a bad field', () => {
  const good = md('headroom');
  assert.match(lintTarget('headroom', good.replace('## Queue\n', '## Kue\n')).join('\n'), /missing: Queue.*extra: Kue/s);
  assert.match(lintTarget('headroom', good.replace('"shipPath": "pr"', '"shipPath": "push"')).join('\n'), /shipPath/);
  assert.match(lintTarget('headroom', good.replace(/"budget": \{[^}]*\}/, '"budget": {}')).join('\n'), /budget/);
  assert.match(lintTarget('headroom', good.replace('"public": true,', '')).join('\n'), /missing public/);
  assert.match(lintTarget('headroom', good.replace('"public": true,', '"public": true, "extra": 1,')).join('\n'), /unknown field extra/);
  assert.match(lintTarget('headroom', good.replace('"riskPaths": [', '"riskPaths": [{ "match": "(", "why": "x" },')).join('\n'), /riskPaths: \[0\]: match is not/);
  assert.match(lintTarget('headroom', good.replace('"riskPaths": [', '"riskPaths": [{ "repo": "a/b", "match": ".", "why": "x" },')).join('\n'), /repo a\/b is not a repo/);
});

test('banned: harness-only names, not ordinary words', () => {
  assert.equal(banned('Never use AskUserQuestion.').length, 1);
  assert.equal(banned('Build it on Sonnet in a subagent.').length, 2);
  assert.equal(banned('Queue it with ask_decision.').length, 1);
  assert.deepEqual(banned('Build it on the standard tier in a separate session.'), []);
  assert.deepEqual(banned(readFileSync(new URL('../RUN.md', import.meta.url), 'utf8')), []);
  assert.deepEqual(banned(readFileSync(new URL('../standards/factory.md', import.meta.url), 'utf8')), []);
});

test('scheduleProblems: budget hours and tokens must match the target (job runs exempt)', () => {
  assert.deepEqual(scheduleProblems({ runs: [{ target: 'a', budgetHours: 3, budgetTokens: 9 }] }, { a: { budget: { hours: 3, tokens: 9 } } }), []);
  assert.deepEqual(scheduleProblems({ runs: [{ target: 'a', job: 'gm', budgetHours: 1, budgetTokens: 2 }] }, { a: { budget: { hours: 3, tokens: 9 } } }), []);
  assert.equal(scheduleProblems({ runs: [{ target: 'a', budgetHours: 2, budgetTokens: 9 }] }, { a: { budget: { hours: 3, tokens: 9 } } }).length, 1);
  assert.match(scheduleProblems({ runs: [{ target: 'a', budgetHours: 3, budgetTokens: 8 }] }, { a: { budget: { hours: 3, tokens: 9 } } })[0], /budgetTokens/);
});

test('harnessProblems: every harness declares limits per tier and its provider', () => {
  const h = JSON.parse(readFileSync(new URL('../ops/harnesses.json', import.meta.url), 'utf8'));
  assert.deepEqual(harnessProblems(h), []);
  const limits = { small: { turns: 1, tokens: 1 }, standard: { turns: 1, tokens: 1 }, deep: { turns: 1, tokens: 1 } };
  assert.match(harnessProblems({ x: { provider: 'anthropic', privateCode: true } }).join(), /limits must give/);
  assert.match(harnessProblems({ x: { provider: 'anthropic', privateCode: true, limits: { ...limits, deep: { turns: 0, tokens: 1 } } } }).join(), /limits.deep/);
  assert.match(harnessProblems({ x: { provider: 'minimax', privateCode: true, limits } }).join(), /only an anthropic provider/);
});

test('requiredLabels and agentsPointer', () => {
  const l = requiredLabels({ labels: { 'needs-decision': 'needs-decision', 'ready-for-human': 'ready-for-human', security: 'area:security', workflow: ['needs-info'] }, first: ['own-client'] });
  assert.ok(l.includes('area:security') && l.includes('own-client') && l.includes('model:deep'));
  assert.deepEqual(agentsPointer('See https://github.com/michellzappa/factory/blob/main/targets/bipe.md', 'bipe'), { factory: true, playbook: true });
  assert.deepEqual(agentsPointer('nothing', 'bipe'), { factory: false, playbook: false });
});

test('SECTIONS has no repeats', () => {
  assert.equal(new Set(SECTIONS).size, SECTIONS.length);
});

test('handSteps: a key or dashboard step for mz is flagged, an in-person step and code blocks are not', () => {
  assert.equal(handSteps('- **Keys.** Create the API key, then label `ready-for-human`.').length, 1);
  assert.equal(handSteps('Text.\n\n- mz sets the secret in the dashboard.').length, 1);
  assert.deepEqual(handSteps('- Label `ready-for-human` with the one login step.'), []);
  assert.deepEqual(handSteps('```json\n{"ready-for-human": "x", "secret": 1}\n```'), []);
});

test('readmeProblems: README links every standard and target', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const stds = readdirSync(new URL('../standards/', import.meta.url)).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3));
  assert.deepEqual(readmeProblems(readme, stds, names), []);
  assert.deepEqual(readmeProblems('[a](standards/a.md)', ['a', 'b'], ['c']), ['README.md does not link standards/b.md', 'README.md does not link targets/c.md']);
});

test('lintTarget: the intake field', () => {
  const good = md('headroom');
  const swap = (v) => good.replace(/"intake": \[[\s\S]*?\n  \]/, `"intake": ${JSON.stringify(v)}`);
  assert.deepEqual(lintTarget('headroom', swap([])), []);
  assert.match(lintTarget('headroom', swap([{ source: 'fax', by: 'run' }])).join('\n'), /source must be one of/);
  assert.match(lintTarget('headroom', swap([{ source: 'notes', note: 'Bugs', by: 'skill' }])).join('\n'), /needs skill/);
  assert.match(lintTarget('headroom', swap([{ source: 'inbox', workspace: 'hq', by: 'planned' }])).join('\n'), /needs issue/);
  assert.match(lintTarget('headroom', swap([{ source: 'tasks', system: 'septena', by: 'run' }])).join('\n'), /tasks needs/);
  assert.match(lintTarget('headroom', swap([{ source: 'file', repo: 'a/b', path: 'x.md', by: 'run', color: 1 }])).join('\n'), /unknown key color/);
  assert.match(lintTarget('headroom', swap([{ source: 'notes', by: 'planned', issue: 'https://github.com/a/b/issues/1' }])).join('\n'), /notes needs note/);
  assert.match(lintTarget('headroom', swap([{ source: 'notes', note: 'Bugs', by: 'run', auto: 'hourly' }])).join('\n'), /only with by skill/);
  assert.deepEqual(lintTarget('headroom', swap([{ source: 'notes', note: 'Bugs', by: 'skill', skill: 'x', auto: 'mz-mini, hourly' }])), []);
  assert.deepEqual(lintTarget('headroom', swap([{ source: 'tasks', system: 'septena', project: 'zprzeh', by: 'intake' }])), []);
  assert.match(lintTarget('headroom', swap([{ source: 'tasks', system: 'septena', area: 'septena', by: 'run' }])).join('\n'), /system septena with project/);
  assert.match(lintTarget('headroom', swap([{ source: 'file', repo: 'a/b', path: 'x.md', by: 'intake' }])).join('\n'), /by intake is only for Septena tasks/);
  assert.match(lintTarget('headroom', swap([{ source: 'notes', note: 'Bugs', by: 'daily' }])).join('\n'), /by must be run, intake, skill or planned/);
});

test('lightProblems: the registry passes; bad entries are caught', () => {
  const light = JSON.parse(readFileSync(new URL('../ops/light.json', import.meta.url), 'utf8'));
  const blocks = Object.fromEntries(names.map((n) => [n, JSON.parse(/```json factory-target\n([\s\S]*?)\n```/.exec(md(n))[1])]));
  assert.deepEqual(lightProblems(light, blocks), []);
  const bad = {
    standards: LIGHT,
    repos: [
      { name: 'T', repo: 'o/t', path: null, ships: false, apply: ['agents', 'gates'], issues: {} },
      { name: 'P', repo: 'o/p', path: 'Dev/p', ships: true, apply: ['agents', 'gates'], issues: { changelog: '12' } },
      { name: 'Q', repo: 'o/p', path: null, ships: false, apply: ['agents', 'privacy'], issues: {} },
    ],
  };
  const p = lightProblems(bad, { t: { issueRepos: ['o/t'], codeRepos: [] } });
  assert.ok(p.some((x) => /o\/t: is a repo of target t/.test(x)));
  assert.ok(p.some((x) => /path must be/.test(x)));
  assert.ok(p.some((x) => /ships, so apply must include privacy/.test(x)));
  assert.ok(p.some((x) => /issues.changelog names a standard that is not in apply/.test(x)));
  assert.ok(p.some((x) => /issues.changelog must be #n/.test(x)));
  assert.ok(p.some((x) => /listed twice/.test(x)));
  assert.ok(p.some((x) => /apply must include gates/.test(x)));
  assert.ok(p.some((x) => /privacy applies only when ships is true/.test(x)));
});

test('requiredLabels: a first label scoped by issueLabels is required only on that repo', () => {
  const t = {
    labels: { 'needs-decision': 'needs-decision', 'ready-for-human': 'ready-for-human', security: 'security', workflow: [] },
    first: ['grading', 'urgent'],
    issueLabels: { 'org/hindsight': 'grading' },
  };
  assert.ok(requiredLabels(t, 'org/hindsight').includes('grading'));
  assert.ok(requiredLabels(t, 'org/hindsight').includes('urgent'));
  assert.ok(!requiredLabels(t, 'org/site').includes('grading'));
  assert.ok(requiredLabels(t, 'org/site').includes('urgent'));
});
