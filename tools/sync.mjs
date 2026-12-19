// Vendors the factory into an app repo.
//   tools/*.mjs (scripts)  -> vendor/factory/<file>
//   lib/*.ts    (runtime)  -> <lib dir>/<file>, only with --lib
// vendor/factory/manifest.json records the commit, the lib dir and a hash per
// file. --check fails when the app repo's copy differs from this checkout.
//
// Usage: node tools/sync.mjs <app repo dir> [--lib <dir in the repo>]
//        node tools/sync.mjs <app repo dir> --check
// The lib dir defaults to the one in the manifest. A repo whose build reads
// only src/ (bipe-api) uses --lib src/vendor/factory.
// Node built-ins only.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOOLS = ['changelog.mjs', 'features.mjs', 'haptics.mjs', 'ratings.mjs', 'site-check.mjs', 'version.mjs'];
const LIBS = readdirSync(join(ROOT, 'lib')).filter((f) => f.endsWith('.ts')).sort();
const sha256 = (data) => createHash('sha256').update(data).digest('hex');
const hashes = (dir, names) => Object.fromEntries(names.map((n) => [n, sha256(readFileSync(join(ROOT, dir, n)))]));

const args = process.argv.slice(2);
const target = args[0];
const check = args.includes('--check');
const libFlag = args.indexOf('--lib');
if (!target || target.startsWith('--') || (libFlag !== -1 && !args[libFlag + 1])) {
  console.error('usage: sync.mjs <app repo dir> [--lib <dir>] | <app repo dir> --check');
  process.exit(2);
}
const repo = resolve(target);
const dest = join(repo, 'vendor', 'factory');
const manifestFile = join(dest, 'manifest.json');
const old = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
const libDir = libFlag !== -1 ? args[libFlag + 1] : old.lib?.dir;
const want = { files: hashes('tools', TOOLS), lib: libDir ? { dir: libDir, files: hashes('lib', LIBS) } : undefined };

if (check) {
  const stale = TOOLS.filter((n) => old.files?.[n] !== want.files[n]);
  if (want.lib) stale.push(...LIBS.filter((n) => old.lib?.files?.[n] !== want.lib.files[n]).map((n) => `${libDir}/${n}`));
  // A hand edit: the bytes on disk differ from the manifest.
  for (const n of TOOLS) if (existsSync(join(dest, n)) && sha256(readFileSync(join(dest, n))) !== old.files?.[n]) stale.push(`${n} (edited by hand)`);
  if (want.lib) for (const n of LIBS) {
    const f = join(repo, libDir, n);
    if (existsSync(f) && sha256(readFileSync(f)) !== old.lib?.files?.[n]) stale.push(`${libDir}/${n} (edited by hand)`);
  }
  if (stale.length) {
    console.error(`factory: ${target} has an old or edited copy of ${[...new Set(stale)].join(', ')}. Run: node tools/sync.mjs ${target}`);
    process.exit(1);
  }
  console.log(`factory: ${target} is current`);
} else {
  const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  mkdirSync(dest, { recursive: true });
  for (const n of TOOLS) copyFileSync(join(ROOT, 'tools', n), join(dest, n));
  if (want.lib) {
    mkdirSync(join(repo, libDir), { recursive: true });
    for (const n of LIBS) copyFileSync(join(ROOT, 'lib', n), join(repo, libDir, n));
  }
  const manifest = { source: 'https://github.com/michellzappa/factory', commit, files: want.files, ...(want.lib ? { lib: want.lib } : {}) };
  writeFileSync(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(dest, 'README.md'),
    `# vendor/factory\n\nCopied from ${manifest.source} at ${commit} by \`tools/sync.mjs\`.${want.lib ? ` The runtime library is in \`${libDir}/\`.` : ''}\nDo not edit these files here. Change them in the factory repo and sync again.\n\`node tools/sync.mjs <this repo> --check\` (in the factory) fails on an old copy or a hand edit.\n`,
  );
  console.log(`factory: copied ${[...TOOLS, ...(want.lib ? LIBS.map((n) => `${libDir}/${n}`) : [])].join(', ')} at ${commit} into ${repo}`);
}
