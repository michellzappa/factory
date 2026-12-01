# Alerts: the house standard

Status: standard, 2026-12-01. Source: Starlings `services/control-plane/src/ops.ts`
(failure counts and operator mail), Bipe Magalu daily mail, the GitHub and
Vercel mail in mz's inbox from 2026-11-17 to 2026-12-01.

mz wants warnings. mz does not want the same warning many times, a warning
that an agent can fix, or a warning about work that is still in progress.

Write rules for agents in ASD-STE100 technical English.

---

## 1. What is a warning

A warning tells mz that something mz relies on is broken now, and what the
next step is. Only these are warnings:

- A production service fails: a Worker step, a backup, a scheduled sweep, a
  deploy, a release.
- `main` is red in a repo that deploys or releases from `main`.
- A cost or a quota passes a limit.
- A credential, a certificate or a domain expires or is removed.

These are not warnings and must not mail mz:

- A red check on a pull request or a branch. The agent that opened it fixes
  it (factory standard §9).
- A failure that the next attempt fixes by itself. Retry first; count it only
  when it persists (a minimum count per kind).
- A spike or experiment workflow. It runs by hand (`workflow_dispatch`) or it
  cannot fail the run.

## 2. How often

- **One mail per incident start.** A kind mails when it starts to fail.
- **Then at most one mail a day** while it keeps failing. Not every few hours.
- **A recovered line** in the next mail when a kind that mailed has stopped
  failing. mz must know that a warning is over without checking.
- **One mail per sender per run.** A service that finds several failing kinds
  sends one digest, not one mail per kind.
- **One line per cause.** Kinds that fail with the same detail in the same run
  are one line that lists the kinds.

## 3. What a warning says

- The subject names the app, the instance (workspace, host) and the count:
  `Starlings Envisioning: 3 failures`.
- Each line names the kind, the count today and yesterday, the last time, and
  the last detail (no personal data).
- Each kind that has a known next step names it in the mail. A kind with no
  next step links the runbook section.
- The sender address is the current one for that service. A mail from a
  retired address means an old copy of the service still runs: treat that as
  a warning of its own.

## 4. Where a warning goes

- Production failures: mail to the operator address, from the service.
- `main` red: GitHub mails the person who pushed. Agents push as mz, so
  GitHub also mails mz about every pull request run. mz keeps GitHub's
  Actions mail on, and a mail filter moves `PR run failed` mail out of the
  inbox. `Run failed: … - main` mail stays in the inbox.
- Questions are not warnings. They go to Starlings `ask_decision` (factory
  standard §2).

## 5. Fix the cause, then the alert

A warning that repeats is a bug. When an agent sees one:

1. Fix the cause when it is in code, and say so in the PR.
2. When the cause is outside code (a secret, a dashboard, an account), file
   one issue with the evidence and the one step for mz. Do not mail again.
3. When the cause is noise (a transient blip, a spike), change the alert
   rule in the same PR: a minimum count, a retry, or `workflow_dispatch`.

## 6. Checklist for a new app

- Failure counts per kind and per day, in the app's own store.
- One operator digest per run, with the rules in §2 and §3.
- A runbook section `Alerts` that lists each kind and its next step.
- CI: path filters and `concurrency` with `cancel-in-progress` on pull
  requests, so a quota warning does not come from wasted runs.
