// Waits for the checks of a PR and says green, red or pending, with any
// GitHub token (RUN.md step 7, standards/factory.md §10).
//
// `gh pr checks` reads every check run, and a fine-grained token cannot:
// GitHub gives fine-grained tokens no Checks permission, so the call fails
// with "Resource not accessible by personal access token" (the cmux VMs,
// docs/machines.md). This tool reads what such a token can read:
//   - the verdict: the PR's statusCheckRollup state (it counts every check
//     run and status);
//   - the details: the Actions runs of the head commit and its commit
//     statuses (Vercel, for example).
//
// Usage: node tools/pr-checks.mjs <owner/repo> <pr> [--watch] [--interval <s>] [--timeout <min>]
// Exit: 0 green (or no checks), 1 red, 2 pending (without --watch, or at the timeout).
// Node built-ins only.

import { execFileSync } from 'node:child_process';

const RED = new Set(['FAILURE', 'ERROR']);
const BAD_RUN = new Set(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure']);

/** green, red or pending, from a statusCheckRollup state (null: no checks). */
export function verdict(state) {
  if (state == null || state === 'SUCCESS') return 'green';
  if (RED.has(state)) return 'red';
  return 'pending';
}

/** One line per Actions run and commit status. */
export function details(runs = [], statuses = []) {
  const lines = [];
  for (const r of runs) {
    const s = r.status !== 'completed' ? r.status : r.conclusion;
    lines.push(`${BAD_RUN.has(r.conclusion) ? 'x' : r.status === 'completed' ? 'ok' : '..'} ${r.name}: ${s}`);
  }
  for (const s of statuses) {
    lines.push(`${s.state === 'success' ? 'ok' : s.state === 'pending' ? '..' : 'x'} ${s.context}: ${s.state}`);
  }
  return lines;
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
}

/** The head commit of a PR with its check state, Actions runs and statuses. */
export function read(repo, pr) {
  const [owner, name] = repo.split('/');
  const q = `query($o:String!,$n:String!,$p:Int!){repository(owner:$o,name:$n){pullRequest(number:$p){commits(last:1){nodes{commit{oid statusCheckRollup{state}}}}}}}`;
  const data = JSON.parse(gh(['api', 'graphql', '-f', `query=${q}`, '-F', `o=${owner}`, '-F', `n=${name}`, '-F', `p=${pr}`]));
  const commit = data.data.repository.pullRequest.commits.nodes[0]?.commit;
  if (!commit) throw new Error(`${repo}#${pr}: no commits`);
  const runs = JSON.parse(gh(['api', `repos/${repo}/actions/runs?head_sha=${commit.oid}&per_page=100`])).workflow_runs ?? [];
  const statuses = JSON.parse(gh(['api', `repos/${repo}/commits/${commit.oid}/status`])).statuses ?? [];
  return { sha: commit.oid, state: commit.statusCheckRollup?.state ?? null, runs, statuses };
}

function main(argv) {
  const [repo, pr] = argv.filter((a, i) => !a.startsWith('--') && !['--interval', '--timeout'].includes(argv[i - 1]));
  if (!repo?.includes('/') || !/^\d+$/.test(pr ?? '')) {
    console.error('usage: node tools/pr-checks.mjs <owner/repo> <pr> [--watch] [--interval <s>] [--timeout <min>]');
    process.exit(64);
  }
  const opt = (n, d) => (argv.includes(n) ? Number(argv[argv.indexOf(n) + 1]) : d);
  const watch = argv.includes('--watch');
  const interval = opt('--interval', 30) * 1000;
  const deadline = Date.now() + opt('--timeout', 60) * 60 * 1000;
  for (;;) {
    const s = read(repo, Number(pr));
    const v = verdict(s.state);
    if (!watch || v !== 'pending' || Date.now() > deadline) {
      console.log(`${repo}#${pr} ${s.sha.slice(0, 7)}: ${v}${s.state == null ? ' (no checks reported)' : ''}`);
      for (const l of details(s.runs, s.statuses)) console.log(`  ${l}`);
      process.exit(v === 'green' ? 0 : v === 'red' ? 1 : 2);
    }
    execFileSync('sleep', [String(interval / 1000)]);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
