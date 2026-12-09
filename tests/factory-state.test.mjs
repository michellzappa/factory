import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { plan, rankMilestones, readTarget, reportSkeleton, tier, toolchain } from '../tools/factory-state.mjs';

const raw = JSON.parse(readFileSync(new URL('./fixtures/factory-state.json', import.meta.url), 'utf8'));
const md = (json) => `# Target: X\n\n\`\`\`json factory-target\n${JSON.stringify(json)}\n\`\`\`\n`;
const target = readTarget(md({ tracker: 'o/app', issueRepos: ['o/app', 'o/site'], codeRepos: ['o/lib'], milestonesDoc: 'docs/M.md' }), 'x');
const now = new Date('2026-12-03T12:00:00Z');
const nums = (list) => list.map((i) => `${i.repo === 'o/app' ? '' : i.repo.split('/')[1]}#${i.number}`);

test('every target playbook has a valid factory-target block', () => {
  for (const f of readdirSync(new URL('../targets/', import.meta.url)).filter((n) => n.endsWith('.md'))) {
    const t = readTarget(readFileSync(new URL(`../targets/${f}`, import.meta.url), 'utf8'), f);
    assert.ok(t.issueRepos.includes(t.tracker), f);
    assert.ok(t.milestonesDoc, f);
  }
});

test('readTarget fills defaults and refuses a playbook with no block', () => {
  assert.equal(target.labels['needs-decision'], 'needs-decision');
  assert.equal(target.branchPrefix, 'factory/');
  assert.throws(() => readTarget('# Target: Y\n', 'y'), /no ```json factory-target/);
});

test('rankMilestones: table order, punctuation ignored, gated section, unknown last', () => {
  const doc = '# M\n\nThe M2 milestone is mentioned early in prose.\n\n| **M1 Ship it** | a |\n| **M2: Next — up** | b |\n\n## Gated milestones\n\n| **Pix** | c |\n';
  const r = rankMilestones(['Unknown', 'Pix', 'M2: Next - up', 'M1 Ship it'], doc);
  assert.deepEqual([...r.keys()], ['M1 Ship it', 'M2: Next - up', 'Pix', 'Unknown']);
  assert.equal(r.get('Pix').gated, true);
  assert.equal(r.get('M1 Ship it').gated, false);
  assert.equal(r.get('Unknown').inDoc, false);
});

test('toolchain: swift, android, node', () => {
  assert.equal(toolchain({ title: 'iOS: fix', labels: [] }), 'swift');
  assert.equal(toolchain({ title: 'fix', labels: ['android'] }), 'android');
  assert.equal(toolchain({ title: 'Web: fix', labels: [] }), 'node');
});

test('plan: active milestone, §7 order, skips and carry-over', () => {
  const s = plan(target, raw, now);
  assert.deepEqual(s.active, { title: 'M1 Ship it', open: 7, closed: 2 });
  assert.deepEqual(s.milestones.map((m) => [m.title, m.skipped]), [['M1 Ship it', null], ['M2: Next - up', null], ['Later', 'later'], ['Pix', 'gated']]);
  // M1 in the tracker: p1 (node, swift, android), then p2; then the second issue repo's M1
  // issue; then M2; then the security p1 in Later. Claimed, assigned, blocked, Later and
  // gated issues are out.
  assert.deepEqual(nums(s.candidates), ['#12', '#11', '#13', '#10', 'site#3', '#21', '#22', '#19']);
  assert.deepEqual(nums(s.recent), ['#17']);
  assert.deepEqual(nums(s.triage), ['#23', '#28', '#29', '#24']);
  assert.ok(s.triage.every((i) => i.take));
  assert.deepEqual(s.triage.filter((i) => i.outside).map((i) => i.author), ['stranger']);
  assert.deepEqual(nums(s.intake.stray), ['lib#5']);
  assert.equal(s.intake.outside, 1);
  assert.deepEqual(s.intake.security, [{ repo: 'o/site', id: 'GHSA-x', url: 'a1', createdAt: '2026-11-30T00:00:00Z' }]);
  assert.deepEqual(nums(s.mzList), ['#25']);
  assert.deepEqual(nums(s.carryOver.review), ['#26']);
  assert.deepEqual(nums(s.carryOver.staleBuilding), ['#14', '#27']);
  assert.deepEqual(s.carryOver.factoryPRs.map((p) => `${p.repo}#${p.number}`), ['o/app#50', 'o/lib#9']);
  assert.deepEqual(s.carryOver.redPRs.map((p) => p.number), [50]);
});

test('plan: a track label goes first', () => {
  const s = plan({ ...target, first: ['own-client'] }, raw, now);
  assert.deepEqual(nums(s.candidates).slice(0, 2), ['#22', '#12']);
});

test('report skeleton has the §10 headings with counts', () => {
  const out = reportSkeleton(plan(target, raw, now));
  for (const h of ['Failed or skipped', 'Milestone', 'Shipped', 'Test by hand', "Didn't do", 'Defaults chosen', 'Questions queued', 'Intake', 'Triaged', 'Changelog']) {
    assert.match(out, new RegExp(`^## ${h}$`, 'm'));
  }
  assert.match(out, /Active: M1 Ship it\. Open 7, closed 2\. mz's list: 1\./);
  assert.match(out, /1 red factory PRs/);
});

test('the CLI reads a fixture', () => {
  const r = spawnSync(process.execPath, ['tools/factory-state.mjs', 'headroom', '--fixture', 'tests/fixtures/factory-state.json', '--now', now.toISOString()], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).target, 'headroom');
});

test('tier: the model label, standard by default', () => {
  assert.equal(tier(['model:small', 'ready-for-agent']), 'small');
  assert.equal(tier(['model:deep']), 'deep');
  assert.equal(tier([]), 'standard');
});
