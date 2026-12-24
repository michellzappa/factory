// Docs freshness check (standards/gates.md §5).
// A doc under docs/ that describes code carries front matter:
//   ---
//   verified: YYYY-MM-DD
//   owns: [path, path#Symbol]
//   ---
// A doc is stale when a path in `owns` has a commit after `verified` (author
// date), or an uncommitted change (counts as today). Read the doc against the
// code, then fix the doc or move `verified`. Never move the date without a read.
//
// Usage:
//   node tools/docs-freshness.mjs [--root <dir>]            list stale docs, exit 0
//   node tools/docs-freshness.mjs [--root <dir>] --strict   exit 1 on stale or missing path
//   node tools/docs-freshness.mjs [--root <dir>] --staged   exit 1 when staged change touches
//                                                           owned code without moving verified
// Node built-ins only.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  if (!m) return null;
  const verified = /^verified:\s*(\d{4}-\d{2}-\d{2})\s*$/m.exec(m[1])?.[1];
  const owns = /^owns:\s*\[(.*)\]\s*$/m.exec(m[1])?.[1];
  if (!verified && !owns) return null;
  return { verified, owns: owns ? owns.split(',').map((s) => s.trim()).filter(Boolean) : [] };
}

export function checkDocs({ root, mode = 'list', today = new Date().toISOString().slice(0, 10) } = {}) {
  const dir = root
    ? resolve(root)
    : execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const docsDir = join(dir, 'docs');
  if (!existsSync(docsDir)) return { docs: 0, problems: [] };
  const git = (...a) => execFileSync('git', ['-C', dir, ...a], { encoding: 'utf8' }).trimEnd();

  const docs = readdirSync(docsDir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => ({ path: `docs/${f}`, fm: frontMatter(readFileSync(join(docsDir, f), 'utf8')) }))
    .filter((d) => d.fm);

  const problems = [];
  const dirty = new Set(git('status', '--porcelain').split('\n').filter(Boolean).map((l) => l.slice(3)));
  const staged = mode === 'staged' ? git('diff', '--cached', '--name-only').split('\n').filter(Boolean) : [];

  for (const { path, fm } of docs) {
    if (!fm.verified) {
      problems.push(`${path}: front matter has no verified: YYYY-MM-DD`);
      continue;
    }
    for (const entry of fm.owns) {
      const file = entry.split('#')[0];
      if (!existsSync(join(dir, file))) {
        problems.push(`${path}: owns ${file}, which does not exist`);
        continue;
      }
      if (mode === 'staged') {
        const hit = staged.some((s) => s === file || s.startsWith(file.replace(/\/?$/, '/')));
        if (hit && !(staged.includes(path) && fm.verified === today)) {
          problems.push(`${path}: the commit changes ${file}; read the doc, then fix it or set verified: ${today}`);
        }
        continue;
      }
      const last = git('log', '-1', '--format=%as', '--', file);
      const uncommitted = [...dirty].some((d) => d === file || d.startsWith(file.replace(/\/?$/, '/')));
      const changed = uncommitted ? today : last;
      if (changed && changed > fm.verified) {
        problems.push(`${path}: ${file} changed ${changed}, doc verified ${fm.verified}`);
      }
    }
  }
  return { docs: docs.length, problems };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const mode = args.includes('--staged') ? 'staged' : args.includes('--strict') ? 'strict' : 'list';
  const rIdx = args.indexOf('--root');
  const root = rIdx !== -1 ? args[rIdx + 1] : undefined;
  const { docs, problems } = checkDocs({ root, mode });
  for (const p of problems) console.log(`docs: ${p}`);
  if (!problems.length) console.log(`docs: ${docs} doc(s) fresh`);
  process.exit(problems.length && mode !== 'list' ? 1 : 0);
}
