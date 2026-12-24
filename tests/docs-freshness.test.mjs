import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkDocs, frontMatter } from '../tools/docs-freshness.mjs';

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'docs-freshness-'));
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'pipe' });
  git('init', '-q');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  mkdirSync(join(dir, 'docs'));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/app.js'), 'export const x = 1;\n');
  writeFileSync(join(dir, 'docs/app.md'), '---\nverified: 2026-12-20\nowns: [src/app.js#x]\n---\n\n# App\n');
  git('add', '.');
  git('commit', '-q', '-m', 'init', '--date', '2026-12-20T10:00:00Z');
  return { dir, git };
}

test('frontMatter parses verified and owns, ignores plain docs', () => {
  assert.deepEqual(frontMatter('---\nverified: 2026-12-20\nowns: [a.js, b.js#Foo]\n---\n# Hi\n'), {
    verified: '2026-12-20',
    owns: ['a.js', 'b.js#Foo'],
  });
  assert.equal(frontMatter('# No front matter\n'), null);
});

test('fresh doc passes; uncommitted change or missing owned path fails strict', () => {
  const { dir } = makeRepo();
  try {
    assert.deepEqual(checkDocs({ root: dir, mode: 'strict', today: '2026-12-24' }), { docs: 1, problems: [] });
    writeFileSync(join(dir, 'src/app.js'), 'export const x = 2;\n');
    const stale = checkDocs({ root: dir, mode: 'strict', today: '2026-12-24' });
    assert.equal(stale.problems.length, 1);
    assert.match(stale.problems[0], /src\/app\.js changed 2026-12-24/);

    writeFileSync(join(dir, 'docs/app.md'), '---\nverified: 2026-12-24\nowns: [src/missing.js]\n---\n');
    const missing = checkDocs({ root: dir, mode: 'strict', today: '2026-12-24' });
    assert.match(missing.problems[0], /does not exist/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('staged mode requires verified to move to today when owned code is staged', () => {
  const { dir, git } = makeRepo();
  try {
    writeFileSync(join(dir, 'src/app.js'), 'export const x = 2;\n');
    git('add', 'src/app.js');
    const bad = checkDocs({ root: dir, mode: 'staged', today: '2026-12-24' });
    assert.equal(bad.problems.length, 1);
    assert.match(bad.problems[0], /set verified: 2026-12-24/);

    writeFileSync(join(dir, 'docs/app.md'), '---\nverified: 2026-12-24\nowns: [src/app.js#x]\n---\n\n# App\n');
    git('add', 'docs/app.md');
    const ok = checkDocs({ root: dir, mode: 'staged', today: '2026-12-24' });
    assert.deepEqual(ok, { docs: 1, problems: [] });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
