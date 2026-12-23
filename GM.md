# GM.md: the weekly AI GM run

This file is the procedure of one weekly GM (General Manager) run for a
Primary venture (`job: "gm"` in `ops/schedule.json`). The GM sits above the
coding factory: the factory builds tickets; the GM reads real external state,
decides which tickets should exist, sweeps stale noise, and delivers one
weekly Board Packet to mz.

Rules for autonomy and verification live in
[standards/autonomy.md](standards/autonomy.md) and
[standards/verification.md](standards/verification.md). Where this file and a
standard disagree, the standard wins.

Write issues, comments and the Board Packet in ASD-STE100 technical English.
No time estimates. No em dashes.

## The GM run

`tools/factory-cron.mjs` starts it once a week on the `deep` tier
(`lock: false`). It builds no code, takes no build lock and opens no
worktree.

### 1. Check that it may run

- Pull `~/Dev/factory` (`git -C ~/Dev/factory pull --ff-only`).
- Stop and write one line to `~/Dev/factory-reports/gm-<target>-<YYYY-MM-DD>.md`
  if the target has no `/strategy/constitution` document in its Starlings
  workspace or if required read-only connectors are missing.

### 2. Read the Venture Constitution

Open `/strategy/constitution` in the target's Starlings workspace. Read:

- Current quarter North Star and objective metric.
- Active priorities (max 3).
- Venture-specific Tier 2 red lines.
- Weekly issue cap and budget guardrails.

Read the target's milestones document (`milestonesDoc` in
`targets/<target>.md`) and `targets/<target>.md`.

### 3. Read live external state (last 7 days)

Collect only observed facts. Record "unknown (source unavailable)" for any
missing metric; never invent numbers.

- **Delivery and quality:** run `node ~/Dev/factory/tools/ledger.mjs report <target> --since <7 days ago>` and `node ~/Dev/factory/tools/factory-state.mjs <target>`. Check open `agent:failed`, `needs-decision`, and `ready-for-human` counts.
- **Commercial and adoption:**
  - For **Envisioning**: read the workspace company view (signed ARR, at-risk
    renewals, active and quiet pipeline, open leads), research-loop and
    hindsight grading digests, and site traffic/search performance.
  - For **Septena**: read site/search analytics, AEO checks, support inbox
    themes, beta/subscription counts, and open Review items.
  - For **Starlings**: read active workspace/pilot telemetry, support inbox
    themes, and deploy health.
- **User friction:** read support messages, recent feedback notes and crash or
  uptime alerts from the last 7 days.

### 4. Sweep stale noise (anti-trivia)

Apply [standards/autonomy.md](standards/autonomy.md) §3:

1. **Expired Tier 1 defaults:** any open `needs-decision` issue or workspace
   decision past its 7-day default window with a recorded reversible default:
   apply the default, record the decision, and move the issue to
   `ready-for-agent`.
2. **Stale trivia decisions:** any workspace decision older than 7 days past
   `default_by` that refers to a retired workflow or obsolete screenshot:
   withdraw it with a one-line reason.
3. **Stale quick notes:** flag or archive untriaged quick notes older than
   30 days that lack a client name or deadline.

Never apply a default on a Tier 2 decision (pricing, money, privacy,
destructive migration, external commitment).

### 5. Generate and rank the next week's backlog

Compare live state (step 3) against the Venture Constitution (step 2):

1. **File up to 5 new `ready-for-agent` issues** in the target's tracker that
   directly move the active objective (fixing top user friction, closing a
   verification or `deployCheck` gap, addressing an AEO/conversion drop, or
   preparing a renewal/association brief). Follow the issue shape in
   [standards/factory.md](standards/factory.md) §3 and tag `Source: gm, <YYYY-MM-DD>`.
2. **Drop or park low-value noise:** move issues that do not serve the active
   objective to `Later` with a one-line `Default chosen` comment.
3. **Prepare human-room drafts (never send):**
   - For **Envisioning**: draft renewal check-ins for accounts within 90 days
     of renewal and pre-filled briefs for top association moments. Stage them
     as drafts or workspace notes; never email a client autonomously.
   - For **Septena**: draft the weekly changelog/user update from merged
     changes ([standards/house.md](standards/house.md) §8); stage for mz's
     yes.

### 6. Publish the Weekly Board Packet

Post **one** message (max 1 page) to the target's Starlings workspace, and
save a mirror to `~/Dev/factory-reports/gm-<target>-<YYYY-MM-DD>.md`:

1. **Scorecard:** objective metric now vs. 7 days ago, plus any red alerts.
2. **Shipped and verified:** what merged and passed verification in the last
   7 days, grouped by risk (`low`, `medium`, `high`).
3. **Swept:** expired defaults applied, stale decisions/notes archived.
4. **Queued for next week:** the issues filed or re-ranked (max 5), with one
   sentence on how each moves the objective.
5. **Drafts ready:** prepared client/user drafts awaiting send approval.
6. **Decisions for mz (max 3):** only real Tier 2 calls, each with 2 to 3
   concrete options and one recommendation. If none exist, write `None.`
