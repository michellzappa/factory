import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, appendFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vendorProblems } from '../tools/changelog.mjs';

const sync = (...a) => spawnSync(process.execPath, ['tools/sync.mjs', ...a], { encoding: 'utf8' });

test('sync with --lib copies tools and lib, check passes, a hand edit fails', () => {
  const repo = mkdtempSync(join(tmpdir(), 'factory-sync-'));
  assert.equal(sync(repo, '--lib', 'src/vendor/factory').status, 0);
  assert.ok(existsSync(join(repo, 'vendor/factory/changelog.mjs')));
  assert.ok(existsSync(join(repo, 'vendor/factory/site-check.mjs')));
  assert.ok(existsSync(join(repo, 'src/vendor/factory/app-intake.ts')));
  assert.ok(existsSync(join(repo, 'src/vendor/factory/ai-traffic.ts')));
  const manifest = JSON.parse(readFileSync(join(repo, 'vendor/factory/manifest.json'), 'utf8'));
  assert.equal(manifest.lib.dir, 'src/vendor/factory');
  assert.equal(sync(repo, '--check').status, 0);
  assert.deepEqual(vendorProblems(join(repo, 'vendor/factory')), []);

  appendFileSync(join(repo, 'src/vendor/factory/app-intake.ts'), '\n// edit\n');
  assert.equal(sync(repo, '--check').status, 1);
  assert.match(vendorProblems(join(repo, 'vendor/factory'))[0], /src\/vendor\/factory\/app-intake\.ts: edited by hand/);

  // A later sync without --lib keeps the lib dir from the manifest.
  assert.equal(sync(repo).status, 0);
  assert.equal(sync(repo, '--check').status, 0);
});

test('sync without --lib vendors only the tools', () => {
  const repo = mkdtempSync(join(tmpdir(), 'factory-sync-'));
  assert.equal(sync(repo).status, 0);
  assert.equal(JSON.parse(readFileSync(join(repo, 'vendor/factory/manifest.json'), 'utf8')).lib, undefined);
  assert.equal(sync(repo, '--check').status, 0);
});
