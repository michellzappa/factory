// The one way a factory run merges a PR (standards/factory.md §9; RUN.md step
// 8.7). It reads the state itself and calls gh without a shell, so a failed
// check cannot get lost in a script.
//
// Usage: node tools/merge.mjs <owner/repo> <pr> [--mz-yes "<words>"] [--no-ci] [--dry-run]
//   --mz-yes   mz approved this PR: covers the risk score and a failed or
//              missing review, never a red or pending check. The words go on
//              the PR as a comment.
//   --no-ci    the repo has no CI. Without it, a PR with no checks is refused.
// A revert PR of the deploy check (<branchPrefix>revert-<sha>) needs green
// checks only. Exit 0 merged, 1 refused, 2 bad input or a failed call.
// Node built-ins only.

import { execFileSync } from 'node:child_process';
import { prDiff } from './pr-diff.mjs';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadTargets, parseDiff, score, targetOf } from './blast-radius.mjs';
import { read, verdict } from './pr-checks.mjs';
import { MARK } from './review.mjs';

/** The last independent review: { verdict, sha } or null. */
export function lastReview(reviews) {
  const r = reviews.filter((x) => (x.body ?? '').includes(MARK)).at(-1);
  const m = r && /Independent review: (pass|fail)/.exec(r.body);
  return m ? { verdict: m[1], sha: r.commit_id } : null;
}

/** True when only merge commits came after the reviewed commit. */
export function covers(sha, commits, head) {
  if (sha === head) return true;
  const at = commits.findIndex((c) => c.sha === sha);
  if (at < 0) return false;
  // The commits of main come in with the merge and are not in the PR's list.
  return commits.slice(at + 1).every((c) => c.parents.length > 1);
}

/** The reasons to refuse the merge; [] merges it. */
export function problems({ state, isDraft, head, checksSha, checks, noCi, review, commits, risk, mediumOk, mzYes, revert }) {
  const p = [];
  if (state !== 'OPEN') p.push(`the PR is ${state}`);
  if (isDraft) p.push('the PR is a draft');
  if (checksSha !== head) p.push('the head changed while the tool read the checks');
  if (checks == null) { if (!noCi) p.push('no checks reported: wait for CI, or pass --no-ci when the repo has none'); }
  else if (verdict(checks) !== 'green') p.push(`the checks are ${verdict(checks)}`);
  if (revert || mzYes) return p;
  if (!review) p.push('no independent review on the PR');
  else if (review.verdict !== 'pass') p.push('the last independent review failed');
  else if (!covers(review.sha, commits, head)) p.push('the review is older than the last change');
  if (risk === 'high') p.push('high risk: mz decides');
  if (risk === 'medium' && !mediumOk) p.push('medium risk, and the repo has no deploy check: mz decides');
  return p;
}

const gh = (args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function main(argv) {
  const [repo, pr] = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--mz-yes');
  const i = argv.indexOf('--mz-yes');
  const mzYes = i >= 0 ? argv[i + 1] : null;
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo ?? '') || !/^\d+$/.test(pr ?? '') || (i >= 0 && (!mzYes || mzYes.startsWith('--')))) {
    throw new Error('usage: merge.mjs <owner/repo> <pr> [--mz-yes "<words>"] [--no-ci] [--dry-run]');
  }
  const targets = loadTargets();
  const target = targets[targetOf(repo, targets)];
  if (!target) throw new Error(`no target has the repo ${repo}`);
  if (target.shipPath !== 'pr') throw new Error('this target ships through its land queue');
  const info = JSON.parse(gh(['pr', 'view', pr, '-R', repo, '--json', 'state,isDraft,headRefOid,headRefName']));
  const pages = (path) => JSON.parse(gh(['api', '--paginate', '--slurp', `repos/${repo}/pulls/${pr}/${path}?per_page=100`])).flat();
  const checks = read(repo, Number(pr));
  const risk = score(parseDiff(prDiff(repo, pr)), { riskPaths: target.riskPaths, repo }).level;
  const why = problems({
    state: info.state, isDraft: info.isDraft, head: info.headRefOid, checksSha: checks.sha, checks: checks.state, noCi: argv.includes('--no-ci'),
    review: lastReview(pages('reviews')), commits: pages('commits'), risk,
    mediumOk: Boolean(target.deployCheck?.checks.some((c) => c.repo === repo) || target.mediumMerge?.includes(repo)),
    mzYes, revert: info.headRefName.startsWith(`${target.branchPrefix}revert-`),
  });
  if (why.length) {
    console.log(`refused ${repo}#${pr} (risk ${risk}):\n${why.map((w) => `- ${w}`).join('\n')}`);
    process.exitCode = 1;
    return;
  }
  if (argv.includes('--dry-run')) { console.log(`would merge ${repo}#${pr} (risk ${risk})`); return; }
  if (mzYes) gh(['pr', 'comment', pr, '-R', repo, '--body', `Merged on mz's yes: "${mzYes}" (risk ${risk}).`]);
  gh(['pr', 'merge', pr, '-R', repo, `--${target.mergeMethod}`, '--delete-branch', '--match-head-commit', info.headRefOid]);
  const after = JSON.parse(gh(['pr', 'view', pr, '-R', repo, '--json', 'state,mergeCommit']));
  if (after.state !== 'MERGED') throw new Error(`gh gave no error, but the PR is ${after.state}`);
  console.log(`merged ${repo}#${pr} as ${after.mergeCommit?.oid} (risk ${risk})`);
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (err) { console.error(`merge: ${String(err.stderr || err.message).trim()}`); process.exitCode = 2; }
}
