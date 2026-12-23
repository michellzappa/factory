# Verification: machine-first proof across tasks, code and deploys

Status: standard, 2026-12-23. Source: factory independent review (`factory#113`),
post-deploy auto-revert (`factory#74`), Envisioning "Agreement is not truth"
grading scale, and Septena task review workflow.

Verification is the control loop that lets agents close work without human
bottlenecks. An agent may take over any loop that has an independent,
machine-checkable proof of correctness.

## 1. Core invariants

1. **Generator never grades its own work.** The session or model that writes
   code, drafts research or completes a task never serves as its verifier.
2. **Proof before closure.** No automated loop closes a task, merges a PR or
   publishes a data refresh without a recorded verification receipt.
3. **Fail closed, revert automatically.** When a post-deploy verification
   check fails, the pipeline reverts through the normal ship path before
   paging mz.
4. **Human verification is scarce.** Reserve human review strictly for Tier 2
   work ([autonomy.md](autonomy.md) §1): taste, pricing, external
   commitments, legal/privacy boundaries and physical device checks.

## 2. Verification modes

Every unit of work (a Septena task, a GitHub issue, a PR, a research batch)
carries one verification mode:

| Mode | Applies to | Who closes it | Required proof |
| --- | --- | --- | --- |
| `verify:auto` | Tier 0 and Tier 1 work (bugs, schemas, tests, internal tools, research refreshes, additive web/API changes). | The verifier or factory run, automatically. | Green deterministic gate + independent verifier pass + live deploy check (when deployed). |
| `verify:human` | Tier 2 work (pricing, brand/public copy shifts, outward offers, auth/billing, destructive migrations, visual/device taste). | mz, in Review or on the issue/PR. | Concrete one-sentence observable exit test run against the live surface. |

## 3. Verification receipts

Every `verify:auto` closure records a structured receipt in the system that
owns the work (PR comment, run ledger, Septena task turn or research log):

- `producer`: agent/harness and model id that built the change.
- `verifier`: independent agent/harness, CI workflow or script that checked
  it (`verifier != producer`).
- `check`: exact command, CI workflow, test suite or health URL that passed.
- `evidence`: commit SHA, PR URL, HTTP status or passing count.
- `rollback`: exact revert command or revert PR path.

## 4. The three verification layers

### Layer A: Code and deploys (the factory)

1. **Deterministic gate:** one `verify` command per repo shared by hooks and
   CI ([gates.md](gates.md)).
2. **Independent diff review:** `tools/review.mjs` checks every `low` and
   `medium` PR on a separate model with only the diff, issue spec and
   `AGENTS.md` ([factory.md](factory.md) §9).
3. **Live deploy check with auto-revert:** every deployed web app or API
   exposes a health route returning JSON with its deployed git commit SHA
   (`tools/deploy-check.mjs stamp`). Target playbooks declare it in
   `deployCheck`. Medium PRs merge and self-revert on failure.

### Layer B: Tasks and intake (Septena)

Septena is the front door for work ([intake.md](intake.md) §5a).

1. **Tasks that move to GitHub (`Apps` area):** once intake files the issue
   and attaches the link, the task closes immediately. GitHub CI and the
   factory own verification from that point.
2. **Agent-worked tasks inside Septena:** tasks declare `verify: auto` or
   `verify: human` (default `verify: human` for outward or Tier 2 tasks,
   `verify: auto` for internal/code/data tasks with a checkable proof).
3. **Auto-closure on receipt:** a `verify: auto` task closes automatically as
   verified when an independent verifier records a passing receipt. It never
   clutters mz's Review queue.
4. **Human Review stays clean:** only `verify: human` tasks enter Review,
   each with a one-sentence exit test naming the live surface, action and
   observable result.

### Layer C: Research and org work (Envisioning and Starlings)

1. **Claim verification:** every public research claim or signal passes a
   separate verification step that checks primary sources and grades it on
   the 5-step grounding scale (Grounded, Speculative, Indicative, Dubious,
   Fabricated). Fabricated items never ship.
2. **Ontology mutations:** agents stage changes to organizational memory in
   `proposals/` as diffs; validation checks schema and canonical IDs before
   merge.
3. **Milestone exit tests:** split milestone exit tests into `auto` (API,
   schema, build, canary or eval checks verified by the factory) and `human`
   (visual taste or live client room checks). Automated milestones close
   automatically on pass and appear in the weekly Board Packet.

## 5. Adopting this standard

A target meets this standard when:

1. Every active repo has a green CI `verify` gate.
2. Every deployed service exposes its commit SHA on `/health` and configures
   `deployCheck` in its playbook.
3. `riskPaths` marks only true Tier 2 paths as `high`.
4. Septena tasks in `verify:auto` scope do not stall in mz's Review queue.
