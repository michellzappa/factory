// The diff of a pull request. `gh pr diff` fails with HTTP 406 on a PR of more than
// 300 files (a scene recapture). Then this reads the files list and builds the diff
// from it. A binary file has no patch: it gets a one-line "Binary files differ" entry.
import { execFileSync } from 'node:child_process';

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

export function prDiff(repo, pr) {
  try {
    return gh(['pr', 'diff', String(pr), '-R', repo]);
  } catch (e) {
    if (!/too_large|maximum number of files/.test(`${e.stderr ?? ''}${e.message}`)) throw e;
  }
  const files = JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${repo}/pulls/${pr}/files?per_page=100`])).flat();
  return files.map((f) => {
    const from = f.previous_filename ?? f.filename;
    const head = `diff --git a/${from} b/${f.filename}\n--- a/${from}\n+++ b/${f.filename}\n`;
    return head + (f.patch ? `${f.patch}\n` : `Binary files a/${from} and b/${f.filename} differ\n`);
  }).join('');
}
