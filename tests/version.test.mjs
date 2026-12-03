import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { valid, next, compare, judgeChecks } from '../tools/version.mjs';

const TOOL = resolve('tools/version.mjs');

test('format: one-digit minor and patch', () => {
  for (const v of ['0.1.0', '1.0.9', '12.3.4']) assert.ok(valid(v), v);
  for (const v of ['1.0.10', '1.10.0', '01.0.0', '1.0', 'v1.0.0', '1.0.0-beta']) assert.ok(!valid(v), v);
});

test('next: the odometer', () => {
  assert.equal(next('1.0.8'), '1.0.9');
  assert.equal(next('1.0.9'), '1.1.0');
  assert.equal(next('1.9.9'), '2.0.0');
  assert.equal(next('9.9.9'), '10.0.0');
});

test('compare', () => {
  assert.equal(compare('1.2.3', '1.2.3'), 0);
  assert.equal(compare('2.0.0', '1.9.9'), 1);
  assert.equal(compare('1.0.9', '1.1.0'), -1);
});

test('judgeChecks: every required check, newest run wins', () => {
  const run = (name, status, conclusion, started_at) => ({ name, status, conclusion, started_at });
  const names = ['ci', 'deploy'];
  assert.equal(judgeChecks({ check_runs: [run('ci', 'completed', 'success', '1')] }, names).ok, false);
  assert.equal(judgeChecks({ check_runs: [run('ci', 'completed', 'success', '1'), run('deploy', 'in_progress', null, '1')] }, names).ok, false);
  assert.equal(judgeChecks({ check_runs: [
    run('ci', 'completed', 'failure', '2026-01-01T00:00:00Z'), run('ci', 'completed', 'success', '2026-01-02T00:00:00Z'),
    run('deploy', 'completed', 'success', '2026-01-01T00:00:00Z'),
  ] }, names).ok, true);
  assert.equal(judgeChecks({ check_runs: [] }, []).ok, false);
});

test('CLI in a repo: print, next, check, xcconfig, gradle', () => {
  const dir = mkdtempSync(join(tmpdir(), 'factory-version-'));
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' });
  g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  writeFileSync(join(dir, 'VERSION'), '1.0.9\n');
  g('add', '.'); g('commit', '-qm', 'a'); g('commit', '-qm', 'b', '--allow-empty');
  const run = (...a) => spawnSync(process.execPath, [TOOL, ...a], { cwd: dir, encoding: 'utf8' });
  assert.equal(run().stdout.trim(), '1.0.9+2');
  assert.equal(run('--next').stdout.trim(), '1.1.0');
  assert.equal(run('--check').status, 0);
  assert.equal(run('--check', '1.1.0').status, 0);
  assert.equal(run('--check', '1.0.9').status, 1);
  assert.equal(run('--gradle').stdout, 'versionName=1.0.9\nversionCode=2\n');
  assert.equal(run('--xcconfig', 'Version.xcconfig').status, 0);
  assert.match(readFileSync(join(dir, 'Version.xcconfig'), 'utf8'), /MARKETING_VERSION = 1\.0\.9\nCURRENT_PROJECT_VERSION = 2/);
  writeFileSync(join(dir, 'VERSION'), '1.0.10\n');
  assert.equal(run().status, 1);
});
