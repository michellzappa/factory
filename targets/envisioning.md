# Target: Envisioning

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Envisioning.

**Status: ready to run** (2026-12-05, envisioning/envisioning.com#117).
Labels, the GitHub milestones and `docs/MILESTONES.md` exist. The run
starts on the cmux VM `cmux-envisioning` since 2026-12-11 (Worktrees). The first target in the Envisioning org: the
org's own map of repos and lanes is `MAP.md` in the private repo
`envisioning/factory`. This playbook adopts the standards by link, as that
map says.

## Trigger words

"envisioning", "envisioning.com" or "www", or the working directory is under
`~/Dev/Envisioning`. Not Starlings: its repos sit in the same GitHub org but
are the `starlings` target.

## Repos

| Repo | Role | Checkout | Public |
| --- | --- | --- | --- |
| `envisioning/envisioning.com` | Tracker and code: the site, the public MCP at `/mcp`, `llms.txt`, the Markdown twins | `~/Dev/Envisioning/www` | No |
| `envisioning/core` | Code: the CRM and CMS behind the site. Its own issues are not in this queue. | `~/Dev/Envisioning/core-web` | No |
| `envisioning/foresight-skill` | Code: the agent skills that the MCP prompts mirror | `~/Dev/Envisioning/foresight-skill` | Yes |
| `envisioning/vox-silici` | Tracker and code: Vox Silici, the open multi-model panel engine (CLI and MCP). Its issues are in this queue. | `~/Dev/_/vox-silici` | Yes |
| `envisioning/hindsight` | Code, data and grading: Hindsight, the graded forecast record that envisioning.com and the MCP read through GitHub raw. Its `grading` issues are in this queue (Queue); its other issues are not. | `~/Dev/Envisioning/hindsight` | Yes |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "envisioning/envisioning.com",
  "issueRepos": [
    "envisioning/envisioning.com",
    "envisioning/vox-silici",
    "envisioning/hindsight"
  ],
  "codeRepos": [
    "envisioning/core",
    "envisioning/foresight-skill"
  ],
  "milestonesDoc": "docs/MILESTONES.md",
  "labels": {
    "needs-decision": "needs-decision",
    "ready-for-human": "ready-for-human",
    "security": "security",
    "workflow": []
  },
  "first": ["grading"],
  "issueLabels": { "envisioning/hindsight": "grading" },
  "branchPrefix": "factory/",
  "shipPath": "pr",
  "mergeMethod": "squash",
  "worktrees": {
    "envisioning/envisioning.com": "~/Dev/.factory/envisioning-www",
    "envisioning/core": "~/Dev/.factory/envisioning-core",
    "envisioning/foresight-skill": "~/Dev/.factory/envisioning-foresight-skill",
    "envisioning/vox-silici": "~/Dev/.factory/envisioning-vox-silici",
    "envisioning/hindsight": "~/Dev/.factory/envisioning-hindsight"
  },
  "gates": [
    {
      "repo": "envisioning/envisioning.com",
      "match": ".",
      "gate": "pnpm install --frozen-lockfile --silent && rm -rf .next/types .next/dev/types && pnpm typecheck",
      "ci": "typecheck, lockfile and research registry, secrets scan; the Vercel preview build (check \"Vercel\") is the build gate"
    },
    {
      "repo": "envisioning/core",
      "match": ".",
      "gate": "pnpm install --frozen-lockfile --silent && pnpm verify"
    },
    {
      "repo": "envisioning/foresight-skill",
      "match": ".",
      "gate": "for f in skills/*/SKILL.md; do head -1 \"$f\" | grep -qx -- '---' || { echo \"no frontmatter: $f\"; exit 1; }; done"
    },
    {
      "repo": "envisioning/vox-silici",
      "match": ".",
      "gate": null,
      "ci": "test.yml: unittest suite on Python 3.11 and 3.13 (mock models only)"
    },
    {
      "repo": "envisioning/hindsight",
      "match": ".",
      "gate": "pnpm install --frozen-lockfile --silent && pnpm typecheck && pnpm build",
      "ci": "secrets.yml only (the org secrets scan)"
    }
  ],
  "workspace": "envisioning",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "repo": "envisioning/core",
      "match": ".",
      "why": "any change to core"
    },
    {
      "repo": "envisioning/envisioning.com",
      "match": "(^|/)route\\.(ts|js)$|^app/api/",
      "why": "route handlers (CODEOWNERS)"
    },
    {
      "repo": "envisioning/envisioning.com",
      "match": "^(supabase|scripts|vendor)/|^(package\\.json|pnpm-lock\\.yaml|next\\.config\\.mjs|proxy\\.ts)$",
      "why": "CODEOWNERS paths, proxy.ts and agent access"
    },
    {
      "repo": "envisioning/envisioning.com",
      "match": "^lib/(supabase-cms|rate-limit|coding-[\\w-]+|run-sheet|site-pages|site-navigation)\\.ts$|^lib/data/service-offers\\.ts$|^app/(runsheet|workshop|llms\\.txt)/",
      "why": "CODEOWNERS files, the CMS service-role files"
    },
    {
      "match": "(mcp|api[-_]?keys?|auth|stripe|entitlement)",
      "why": "MCP keys and auth, Stripe and entitlements"
    }
  ],
  "deployCheck": null,
  "mediumMerge": ["envisioning/envisioning.com"],
  "modelFloor": {
    "code": "standard",
    "docs": "small"
  },
  "budget": {
    "issues": 5,
    "hours": 2,
    "tracks": 1,
    "tokens": 30000000
  },
  "intake": [
    {
      "source": "tasks",
      "system": "septena",
      "project": "du96jw",
      "by": "intake",
      "why": "Septena project Envisioning.com in the Apps area. Its GitHub repo is the tracker."
    }
  ]
}
```

Read before work: `AGENTS.md` of envisioning.com in full (its Traps section
holds the agent-access, page-weight and MCP rules), `docs/MILESTONES.md`,
`design-system.md`, and the spec that the issue names. Copy follows
`/house/VOICE` and look follows `/house/DESIGN` in the `envisioning`
workspace (open `document:/house/readme` first). For core work, core's
`AGENTS.md`.

Other Envisioning repos: an issue may need a change in a repo that is not in
the block. A repo in mz's lane (`MAP.md` in `envisioning/factory`) is allowed:
add it to the block in the same factory PR first, with its worktree and gate.
A repo in another lane gets a PR only, never a merge (see Never).

## Platforms

Web only. The MCP at `/mcp`, the Markdown twins and `llms.txt` are the agent
surfaces of the same pages: a change to a page's content reaches all three.

## Labels

Standard labels. Security label: `security`. The labels `agent:queued` and
`agent:out-of-scope` belong to the `envisioning/factory` message runtime, not
to this run. Leave them alone.

## Milestones

- Document: `docs/MILESTONES.md` in envisioning.com. Active: Envisioning
  Intelligence. Then `Later`.
- vox-silici issues use the GitHub milestones of `envisioning/vox-silici`
  (`v0.3 Replication`, `v0.4 Platform`). Their rank is in the same
  `docs/MILESTONES.md`.
- Older issues have no milestone. Triage gives each one a milestone (most go
  to `Later`).
- No gated milestones. No extra review steps.

## Queue

No queue script. Use the standard `gh issue list`.

**Grading track** (mz, 2026-12-12: "ensure that factory grades hindsight
work as we have lots of ungraded ones"). The track rule is the label
`grading` on `envisioning/hindsight`: those issues go before the active
milestone. Take **one** grading issue per run, then the milestone work, so
the focus milestones keep moving. Of Hindsight's issues, only `grading`
issues are in this queue; untriaged Hindsight issues are not triaged here.

- Sources: `scripts/refresh-due.mjs` (Hindsight, monthly workflow) opens a
  `refresh` issue per source with an overdue edition, and on the 1st of
  January one `Re-grade: claims whose target year closed in <year>` issue.
  Both carry `grading`, `ready-for-agent` and `model:deep`.
- Read Hindsight's `AGENTS.md` and `docs/HANDOFF.md` first. The runbook
  is there: capture, `pnpm normalize`, two blind grader agents, the
  audit sample and the kappa gate, the final file, `pnpm manifest`.
- Graders are agents on the subscription (`claude -p`, Vox Silici), never
  OpenRouter (Model use, below). A wave that fails the kappa gate is
  reported, not pushed.
- Hindsight commits to `main` after its gate. A release tag (`#76`) waits
  for mz: list it in the report.
- An issue whose window has not closed carries `blocked` (the study posters
  until 1 January): skip it.

## Worktrees

**The machine.** mz decided on 2026-12-11: the factory run starts on the
cmux VM `cmux-envisioning`, the same machine as the research loop
(Research loop).
The machine setup is in [docs/machines.md](../docs/machines.md).

- The checkouts are in `~/work`. `~/Dev/Envisioning/<name>` and
  `~/Dev/_/vox-silici` are links to them, so the paths in this playbook
  are the same as on the mini.
- `git fetch` uses the read-only deploy keys. `git push` and `gh` use the
  machine's GitHub token: a fine-grained token of the `envisioning` org for
  the five repos in the block only. An issue that needs another repo
  waits: the run reports it, and the next interactive session adds the
  repo to the token.
- The envisioning.com `.env` is not on the machine. The local gate is
  `pnpm typecheck`; the Vercel preview build on the PR is the build gate.
- The research loop and the factory run share the machine. Their slots are
  in [ops/schedule.json](../ops/schedule.json).

The worktrees are all on `cmux-envisioning`, made on 2026-12-11 and
reused (core's worktree is the research loop's, made on 2026-12-10):

- envisioning.com: `~/Dev/.factory/envisioning-www`.
- core: `~/Dev/.factory/envisioning-core`.
- foresight-skill: `~/Dev/.factory/envisioning-foresight-skill`.
- vox-silici: `~/Dev/.factory/envisioning-vox-silici` (added 2026-12-06).
- hindsight: `~/Dev/.factory/envisioning-hindsight` (added 2026-12-07,
  envisioning/envisioning.com#163).

Make a missing one with
`git -C <checkout> worktree add --detach <path> origin/main`.

## Gate

| Change | Local gate (on `cmux-envisioning`) | CI on the PR |
| --- | --- | --- |
| envisioning.com | `pnpm typecheck`, after a frozen lockfile install | typecheck, lockfile and research registry, secrets scan, and the Vercel preview build: wait for the `Vercel` check before the merge |
| core | `pnpm verify` (lint, typecheck, test, registry check) | `pr.yml` |
| foresight-skill | Each `SKILL.md` has frontmatter | None |
| vox-silici | None |  `test.yml` (unittest, 3.11 and 3.13) |
| hindsight | `pnpm typecheck && pnpm build`, after a frozen lockfile install. Read its `AGENTS.md` and `docs/HANDOFF.md` first: the repo is public, so no client names and no unpublished data. | secrets scan only |

- A frozen lockfile install is allowed (standard §2).
- A `TS2307` error that names a path under `.next/` is stale generated
  types, not a real error. The gate clears them first.
- Add `pnpm build` to a core gate when the change touches config, routing
  or `next.config.ts` (core `AGENTS.md`).

Gates standard ([gates](../standards/gates.md)): not migrated. No
`scripts/verify`; envisioning.com runs three separate workflows; no copy lint,
no docs freshness. The org secrets scan runs on every PR (`secrets.yml`).

## Ship path

PR, merged by the agent when CI is green. Squash.

- **The repo is a fork** of a private personal repo. `gh` sends a PR to the
  parent by default. Always pass `--repo envisioning/envisioning.com --base main`
  to `gh pr create`, and `--repo envisioning/envisioning.com` to every other
  `gh pr` call.
- **Medium PRs merge.** mz decided on 2026-12-10: an envisioning.com PR
  scored `medium` merges on green CI and a passing review, with no deploy
  check (`mediumMerge`). After the deploy, request each changed page; on a
  5xx or a missing page, revert the merge at once.
- `main` cannot be protected (the fork's plan). No required checks hold a
  merge. **Never `gh pr merge --auto`**: it merges at once.
- CODEOWNERS asks mz to review PRs on the risky paths (`app/api/`,
  `supabase/`, `scripts/`, `package.json`, `next.config.mjs`, the CMS
  service-role files, `lib/data/service-offers.ts`, `app/llms.txt/`). The
  request is advisory. The run still merges when green, as standard §9 says.
  Changes to these paths have the `model:deep` floor (Model floor).
- A change across repos: core first, then envisioning.com. The core-contract
  canary in envisioning.com reads core's API.

## Deploy and release

- Vercel deploys envisioning.com from `main`. After the merge, check the
  Vercel status on the merge commit (`gh api repos/envisioning/envisioning.com/commits/<sha>/status`)
  and that the changed page answers 200. Also check the agent view:
  `curl -s -A ClaudeBot <url> | head -5` prints Markdown, not HTML.
- Vercel deploys core from `main`. Check it the same way.
- **MCP registry.** A change to the MCP tools raises the version in
  `lib/mcp-card.ts`. The `mcp-registry.yml` workflow in envisioning.com
  publishes the live card to the official MCP registry after the deploy.
  Check its run after the merge.
- **Migrations.** A Supabase migration under `supabase/` is applied before
  the code that needs it deploys, with the linked Supabase CLI
  (`pnpm db:apply <file>`). If the CLI on the run's host is not linked to the
  project, link it yourself (`supabase link`). Only if that needs a login
  with no saved session: merge nothing that needs the migration, and label
  `ready-for-human` with that one login step (standard §2).
- **Hosting move.** mz decided on 2026-12-05 to leave Vercel and Supabase
  for Cloudflare. The CMS moves to its own Worker and D1. Hosting moves
  first. The epic is `envisioning/core#317`.
  - Today: Vercel still hosts envisioning.com and core. Supabase holds the
    CMS data. The rules in this section describe this state.
  - Target: Cloudflare Workers for both, and a CMS Worker with D1
    ([the stack](../standards/stack.md)).
  - Update this section, Site and Ship path when each part moves.
- Nothing to release. No store, no version cut.

## Versioning

No versioning ([the versioning standard](../standards/versioning.md) is for
store apps). The MCP server card holds its own version in `lib/mcp-card.ts`.

## Store

None.

## Site

envisioning.com is the site ([the site standard](../standards/site.md)), with
these differences:

- Hosting is Vercel, and the site is a dynamic Next app with ISR, not a
  static build on Cloudflare. Allowed difference: the CMS feeds pages at
  request time, and the Vercel firewall rules in `AGENTS.md` protect agent
  access.
- Has: sitemaps, `robots.ts`, OG images, `llms.txt`, Markdown twins for every
  page (`proxy.ts`, `/api/md`), the MCP at `/mcp`, localized pages.
- Not migrated: no `check-agent-access` and no Markdown-twin check in CI; the
  checks in `AGENTS.md` are `curl` by hand. See the adoption issue.

## Changelog

Not migrated ([the changelog standard](../standards/changelog.md)): no
`changelog/updates/`. Until it is, a PR says `Changelog: none (not adopted)`.
See the adoption issue.

## Feedback

Not migrated ([the feedback standard](../standards/feedback.md)). The contact
form writes to core (`app/contact/action.ts`). Its option values are stored
keys: never change a value, only a label.

## Telemetry

[The telemetry standard](../standards/telemetry.md). Plausible counts
browsers; `pnpm ai:traffic` counts agents and `/mcp` calls from Vercel
metrics. MCP metering without query text is envisioning.com#118. The `/agents`
page promises that the code does not record queries: never store a query or
tool arguments.

- **Exception to the standard (§4).** envisioning.com loads the
  `plausible.io` script directly, not through its own Worker. Fix it during
  the Cloudflare move (Deploy and release).
- **Read side (§9).** The research loop reads Search Console through a
  read-only (Restricted) service account, and the Plausible Stats API with a
  Stats API key (not the Sites API). Both keys live only in the CMS script
  environment. `research:demand` and `research:trending` in
  `envisioning/core` use them (`docs/research-loop/LOOP.md`, "Demand").
  Agents that ask "how is the site doing" use Murmur's
  `get_property_performance` for project `envisioning`, which reads the same
  property with its own copies of the keys (`GSC_CREDENTIALS_ENVISIONING`,
  `ANALYTICS_SECRET_ENVISIONING`).

## Operations

Not migrated ([the operations standard](../standards/operations.md)). The
core-contract canary runs once a day. No outside uptime check, no
deploy-matches-`main` check, no DNS file (DNS is on Cloudflare since
2026-11-18), no backup restore test for the CMS, no cost watch. See the
adoption issue.

### Research loop

The research loop keeps the open radars current: refresh, judge, prune and
extend, one batch a night. It is a job run, not a factory run
(`standards/factory.md` §13, "Job runs"): `envisioning:research-loop` in
`ops/schedule.json`, every day at 09:00 with a 2-hour budget. The procedure,
the scope registry and the write rules are in `docs/research-loop/LOOP.md` in
`envisioning/core`.

- **The machine** (mz, 2026-12-10). The run starts on the cmux cloud VM
  `cmux-envisioning` (Linux x86_64, user `cmux`), not on the mini. Its
  `host` in `ops/schedule.json` is `cmux-envisioning`. The VM's crontab line
  sets `FACTORY_HOST=cmux-envisioning`, because the hostname of every cmux VM
  is `cmux`. The run's folder is `~/Dev/.factory/envisioning-core` on the VM:
  a detached worktree of `~/work/core-web`, with `.env` linked from there.
- **The pause** (mz, 2026-12-10). `pauseExcept` in `ops/schedule.json` lists
  this run, so it runs while `paused: true` stops every other run.
- **Model use is subscription only** (mz, 2026-12-10). Every model call of
  the run goes through `claude -p`, through Vox Silici (the claude, codex and
  agy CLIs on mz's subscription logins), or through a key that a
  subscription includes. Never a gateway (OpenRouter, Vercel AI Gateway, the
  cmux CodeRouter "team" mode) and never a metered API key. The crontab line
  sets `CMUX_CLAUDE_AUTH=own` and `CMUX_CODEX_AUTH=own`, so the cmux
  launchers use mz's own sign-in and never CodeRouter.
- **Known exception.** The www embeddings and graph scripts still call
  metered keys: `OPENROUTER_API_KEY` and `OPENAI_API_KEY` in
  `envisioning/envisioning.com` (`lib/cms/technology-connections.ts`,
  `scripts/*embeddings*`). [envisioning.com#308](https://github.com/envisioning/envisioning.com/issues/308) tracks them. The loop must not
  call them until that issue moves them to a subscription path.

- Every loop write goes through the loop's one write path and is logged as
  a revision. A batch is undone with `pnpm research:revert <batch>`.
- mz decided on 2026-12-05: writes are direct, with a weekly digest and a
  revert. Scope is the published hubs; client hubs stay out.
- The run writes `~/Dev/factory-reports/research-loop-<YYYY-MM-DD>.md`.
- The loop's issues are the "Research loop" milestone on
  `envisioning/envisioning.com`.

## Privacy

Not migrated ([the privacy standard](../standards/privacy.md)). No data
register. The contact, readiness and workshop forms collect personal data.

## House documents

[The house standard](../standards/house.md). The `envisioning` workspace has
`/house/readme`, `/house/VOICE`, `/house/DESIGN` and `/strategy/readme`.
Public copy follows them. Offers, prices and client names are commercial
facts, not copy: they live in `lib/data/service-offers.ts` and change only on
mz's decision.

## Questions

Workspace `envisioning` (envisioning.starlings.work). Extra question cases:

- A new offer, a price, a plan or a tier. `priceEUR` stays `null` until mz
  clears a figure.
- A new or reversed 301 in `next.config.mjs`.
- A change to what the MCP or the site records about a person.
- A write tool on the MCP (read-only was mz's decision on 2026-11-17).

## Report

Workspace `envisioning`. Fallback: the file in the block (standard §13).

## Budget

5 issues or 2 hours. One track.

## Model floor

- Site pages and components: `model:standard` at least.
- `model:deep`: the CODEOWNERS paths (route handlers, `supabase/`, the CMS
  service-role files, `scripts/`, `package.json`, `next.config.mjs`), MCP
  keys and auth, Stripe and entitlements, migrations, `proxy.ts` and the
  firewall-sensitive agent access, and any change to core.
- `model:small` allowed for docs, copy fixes and `SKILL.md` text.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. Septena tasks in the project Envisioning.com (Apps area) go through the intake job ([INTAKE.md](../INTAKE.md)). Sales, lead and strategy tasks stay in the Envisioning area, which the factory does not read.

### Vox Silici

- **No results in the public repo.** Runs, reports, findings, client logos
  and numbers from a run live in the private workspace `~/Dev/_/vox-populi`
  (laptop only). Never commit them to `envisioning/vox-silici`, also not as
  numbers in docs, tests or code strings. Tests use mock models only.
- **No live model calls in a factory run.** A run may not spend mz's
  subscriptions or the MiniMax key on a study. Live runs are mz's.
- Zero runtime dependencies (standard library only). A new dependency is a
  question.
- Squash merge when CI is green. Auto-merge is off in this repo.

## Never

- Merge in a repo outside mz's lane (`MAP.md` in `envisioning/factory`).
  There the run opens a PR and stops.
- Deploy or change a client project, a client radar or a client domain.
- Publish a price, a client name or a new offer without mz's decision.
- Add `noindex`, a challenge or a bot block that reaches agents or AI
  crawlers (`AGENTS.md`, Traps). Never change the Vercel firewall.
- Rename a CRM service key or a contact form value (`AGENTS.md`, Traps).
- Work in `~/Dev/Envisioning/www`: people and other sessions commit there.
- Commit `.env`, `.env.local` or a secret value.
