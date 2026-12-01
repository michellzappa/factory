// Vendors the factory tools into an app repo: vendor/factory/<file> plus manifest.json.
// The vendored copy's --check fails when someone edits it by hand.
//
// Usage: node tools/sync.mjs <app repo dir>          copy the tools and write the manifest
//        node tools/sync.mjs <app repo dir> --check  exit 1 when the app repo's copy is older than this checkout
// Node built-ins only.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FILES = ['changelog.mjs'];
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

const [target, flag] = process.argv.slice(2);
if (!target) {
  console.error('usage: sync.mjs <app repo dir> [--check]');
  process.exit(2);
}
const dest = join(resolve(target), 'vendor', 'factory');
const files = Object.fromEntries(FILES.map((name) => [name, sha256(readFileSync(join(ROOT, 'tools', name)))]));

if (flag === '--check') {
  const manifestFile = join(dest, 'manifest.json');
  const have = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')).files : {};
  const stale = FILES.filter((name) => have[name] !== files[name]);
  if (stale.length) {
    console.error(`factory: ${target} has an old copy of ${stale.join(', ')}. Run: node tools/sync.mjs ${target}`);
    process.exit(1);
  }
  console.log(`factory: ${target} is current`);
} else {
  const commit = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  mkdirSync(dest, { recursive: true });
  for (const name of FILES) copyFileSync(join(ROOT, 'tools', name), join(dest, name));
  const manifest = { source: 'https://github.com/michellzappa/factory', commit, files };
  writeFileSync(join(dest, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(
    join(dest, 'README.md'),
    `# vendor/factory\n\nCopied from ${manifest.source} at ${commit} by \`tools/sync.mjs\`. Do not edit these files here.\nChange them in the factory repo and sync again. \`changelog.mjs --check\` fails on a hand edit.\n`,
  );
  console.log(`factory: copied ${FILES.join(', ')} at ${commit} into ${dest}`);
}
