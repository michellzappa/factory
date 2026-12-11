# Target: Bipe

Follow [../standards/factory.md](../standards/factory.md). This file holds
only the slots and what is different for Bipe.

## Trigger words

"bipe" anywhere in the request, or the working directory is under
`~/Dev/Bipe`.

## Repos

`$BIPE` is the folder that holds the clones side by side. On mz's Mac it is
`~/Dev/Bipe`.

| Repo | Role |
| --- | --- |
| `bipe-chat/bipe` | Tracker, docs, ADRs. No app code. Private. |
| `bipe-chat/bipe-shared` | Shared strings, registries, test vectors, `product/*.json`. Its tools write into the sibling folders. Public. |
| `bipe-chat/bipe-app` | The own client: iOS and Android in one PR. Public. |
| `bipe-chat/bipe-web`, `bipe-api`, `bipe-business` | Web, API, business tools. |
| `bipe-chat/bipe-infra` | Read by bipe-shared gates. The run does not change it. |

The block below is the machine-readable part of this section. `tools/factory-state.mjs` reads it.

```json factory-target
{
  "public": false,
  "tracker": "bipe-chat/bipe",
  "issueRepos": [
    "bipe-chat/bipe"
  ],
  "codeRepos": [
    "bipe-chat/bipe-shared",
    "bipe-chat/bipe-app",
    "bipe-chat/bipe-web",
    "bipe-chat/bipe-api",
    "bipe-chat/bipe-business"
  ],
  "milestonesDoc": "docs/MILESTONES.md",
  "labels": {
    "needs-decision": "needs-decision",
    "ready-for-human": "ready-for-human",
    "security": "security",
    "workflow": []
  },
  "first": [
    "own-client"
  ],
  "branchPrefix": "factory/",
  "shipPath": "pr",
  "mergeMethod": "squash",
  "worktrees": {
    "bipe-chat/bipe": "~/Dev/Bipe/.factory/bipe",
    "bipe-chat/bipe-shared": "~/Dev/Bipe/.factory/bipe-shared",
    "bipe-chat/bipe-app": "~/Dev/Bipe/.factory/bipe-app",
    "bipe-chat/bipe-web": "~/Dev/Bipe/.factory/bipe-web",
    "bipe-chat/bipe-api": "~/Dev/Bipe/.factory/bipe-api",
    "bipe-chat/bipe-business": "~/Dev/Bipe/.factory/bipe-business",
    "bipe-chat/bipe-infra": "~/Dev/Bipe/.factory/bipe-infra"
  },
  "gates": [
    {
      "match": ".",
      "gate": null,
      "ci": "CI on the PR is the only gate"
    }
  ],
  "workspace": "bipe",
  "report": {
    "channel": "workspace",
    "fallback": "~/Dev/factory-reports/<target>-<YYYY-MM-DD>.md"
  },
  "riskPaths": [
    {
      "repo": "bipe-chat/bipe-shared",
      "match": ".",
      "why": "bipe-shared: lockstep, generated files in the sibling repos"
    },
    {
      "match": "(e2ee|crypto|encrypt|ratchet|prekeys?|(^|/)keys/)",
      "why": "end-to-end encryption and keys"
    },
    {
      "match": "(account[-_]?(move|transfer|migrat)|sign-?in|auth)",
      "why": "sign-in and account moves"
    },
    {
      "match": "(pix|billing|payment|subscription|entitlement)",
      "why": "Pix and billing"
    },
    {
      "match": "age[-_]?(assurance|verif|gate|check)",
      "why": "age assurance"
    },
    {
      "repo": "bipe-chat/bipe-api",
      "match": "(^|/)migrations?/",
      "why": "API migrations"
    }
  ],
  "deployCheck": null,
  "modelFloor": {
    "code": "standard",
    "docs": "small"
  },
  "budget": {
    "issues": 6,
    "hours": 3,
    "tracks": 1,
    "tokens": 40000000
  },
  "intake": [
    {
      "source": "tasks",
      "system": "starlings",
      "workspace": "bipe",
      "project": "Bipe",
      "by": "run",
      "why": "Product notes in the bipe workspace. Grant, partner and outreach tasks are mz's: skip them."
    },
    {
      "source": "tasks",
      "system": "septena",
      "area": "bdqc",
      "by": "run",
      "why": "Septena area Bipe. Admin and payment tasks are mz's: skip them."
    },
    {
      "source": "screenshots",
      "by": "skill",
      "skill": "desktop-triage",
      "auto": "mz-mini scheduled task desktop-triage-auto, hourly"
    },
    {
      "source": "inbox",
      "workspace": "bipe",
      "by": "planned",
      "issue": "https://github.com/envisioning/starlings/issues/1507"
    }
  ]
}
```

The iOS and Android forks are archived (ADR 0155). They have no checkout.
Read before work: `$BIPE/bipe/AGENTS.md`, `docs/MILESTONES.md`,
`docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`,
`docs/agents/builds.md`, `docs/platform-parity.md`, and the `AGENTS.md` of
each code repo the day's issues touch.

## Platforms

iOS, Android, web, API. Lockstep (ADR 0031): bipe-shared first.

## Labels

| Role | Label here |
| --- | --- |
| `needs-decision` | `needs-decision` |
| `ready-for-human` | `ready-for-human` (renamed from `mz-manual` 2026-12-01) |

- Security label: `security`.
- The `frozen` label is retired (ADR 0183). Paused work goes to a gated
  milestone or `Later`.
- No area labels. A title starts with the platform (`iOS:`, `Android:`,
  `Web:`, `API:`).

## Milestones

- Document: `docs/MILESTONES.md`. Gated milestones are in its "Gated
  milestones" table and in `GATED` in `scripts/factory-queue.mjs`. When mz
  opens a gate, move the row to the main table, remove the title from
  `GATED`, and write the date and evidence in the row.
- No extra review steps.

## Queue

`node scripts/factory-queue.mjs --all --json` in `$BIPE/bipe` after
`git pull -q --rebase`. States: `ready`, `mz`, `triage`, `blocked`, `held`,
`recent`, `paused`. Run `--stale` too: it lists open issues that commits on
`main` name.

**Track rule (ADR 0155, ADR 0282).** Take `ready` rows from the `side` list
(label `own-client`) first, in dependency order. Then ready issues in "First
paid pilot". Never start a `paused` row: fork work is frozen.

## Worktrees

**The machine.** mz decided on 2026-12-11: the run starts on the cmux VM
`cmux-bipe`, not on the mini. The machine setup is in
[docs/machines.md](../docs/machines.md).

- The checkouts are in `~/work`. `~/Dev/Bipe/<repo>` are links to them, so
  `$BIPE` is `~/Dev/Bipe` as on the mini.
- `git` and `gh` use the machine's GitHub token: a fine-grained token of
  the `bipe-chat` org for the seven repos of this playbook only. Deploy
  keys stay off in the org.
- The VM has no Xcode and no xcodegen. The Xcode project is not in git; CI
  generates it. Skip the `xcodegen generate` step below on this machine.
- The screenshot intake stays on the mini (`desktop-triage`).

One worktree per repo in `$BIPE/.factory/<repo>`, outside every repo:

```zsh
BIPE=${BIPE:-$HOME/Dev/Bipe}; R=bipe-app; N=123; SLUG=short-slug
git -C $BIPE/$R fetch -q origin
W=$BIPE/.factory/$R
[[ -d $W ]] || git -C $BIPE/$R worktree add -f $W origin/main
cd $W && git checkout -q -B factory/$N-$SLUG origin/main && git clean -qfd
```

- Keep all six (`bipe`, `bipe-shared`, `bipe-app`, `bipe-web`, `bipe-api`,
  `bipe-infra`). Park the unused ones detached on `origin/main`. Never remove
  them.
- Before `node tools/gen.mjs` or `gen-test-vectors.mjs` in bipe-shared, put
  `.factory/bipe-app`, `bipe-api` and `bipe` on this issue's branch, so the
  generated files land there. The bipe-shared gates also read
  `.factory/bipe-web` and `.factory/bipe-infra`; without them
  `gen-product-doc.mjs` and `check-drift.mjs` fail with ENOENT.
- Never hand-edit generated Swift or Kotlin.

## Gate

**CI on the PR only** (`docs/agents/builds.md`). No xcodebuild, Gradle or
`scripts/verify` that compiles. Run `xcodegen generate` in `ios/` when
`project.yml` changed.

- Set the hooks once per run: `git config core.hooksPath .bipe-hooks` in
  bipe-api and bipe-web, `.githooks` in bipe-shared. Push with `--no-verify`
  only when a hook compiles.
- Android without a build: do not call a new `MatrixClient` method in a
  presenter constructor. `FakeMatrixClient` lambdas default to
  `lambdaError()`.

Gates standard ([gates](../standards/gates.md)): partly migrated. bipe-api, bipe-web and bipe-shared have `scripts/verify` (changed by default, `--all` for full); bipe-app has none. Hooks live in `.bipe-hooks/` in bipe-api and bipe-web. Mac jobs run on GitHub's hosted `xcode-27` runner, not `mz-mini`, because the apps need Xcode 27.1; `main` depends on hosted Mac capacity. No gitleaks, no docs freshness.

## Ship path

PR per repo per issue, branch `factory/<N>-<slug>`.

- **Push order:** sibling repos first, bipe-shared last. Its `lockstep`
  check reads the sibling branches of the same name when it starts.
- **Merge order:** apps, then web and API, then bipe-shared last. A
  bipe-shared merge before its siblings turns `main` red.
- Keep a PR under 500 added production lines. Else split it into stacked PRs.
- bipe-app PR body needs a `Provenance:` line (sources: spec id, ADR, Matrix
  spec section, SDK API or Bipe file). Check it with
  `PR_TITLE="..." PR_BODY="..." node tools/provenance.mjs` before you open it.
- Update `product/parity.json` and `product/product.json` (`built`, per
  platform) in the same change. A new feature also needs `icon` and
  `figures` (bipe-shared `AGENTS.md`).

## Deploy and release

**The run never deploys or releases.** No `pnpm run deploy`, no rsync to
nodes, no kubectl, no `bump-build.mjs`, no TestFlight or Play upload. Those
are mz's after the merge.

## Versioning

Allowed differences from [the versioning standard](../standards/versioning.md)
(ADR 0227): bipe-app derives the version from release tags, and an untagged
commit carries the next version. `version.json` holds the first version and a
build base that keeps the build number above the archived fork's builds. The
cut records a build after it is public in the store. Not migrated yet: tag
name, green check (the adoption issue on `bipe-chat/bipe`).

## Store

Follows [../standards/store.md](../standards/store.md), with these
differences:

- Listing file: `bipe-shared` `product/appstore.md` (the path stays).
  Stores: iOS and Play. No iPad, no Mac.
- Not yet migrated: `release_notes` in the listing file and `BETA_TEXT` in
  `asc.mjs` hold notes; `asc.mjs` does not upload the App Store listing or
  panels yet; the renderer `bipe-web` `scripts/store-images.mjs` uses satori
  and resvg. See the adoption issue.
- `store-release.yml` runs behind `BIPE_SWITCH_READY`, which mz sets.

## Site

[The site standard](../standards/site.md): `bipe-web`, Vite. **Host exception:** the Brazil node behind Caddy, not Cloudflare, because data stays in Brazil (standard Decision 7). Twins at `<path>index.md`. Not migrated: no `Accept: text/markdown` negotiation, no live agent access check, no JSON-LD check (bipe-chat/bipe#1629).

## Changelog

`changelog/updates/` in bipe-app. The other code repos have none yet (see
[the migration](../docs/migration-2026-12.md)).

## Feedback

[The feedback standard](../standards/feedback.md). Support is the E2EE
support DM plus `Report a problem`; files stay in Brazil for 90 days (LGPD),
shorter than the standard. Not migrated: the screenshot comes from the photo
picker, not the app's own window; no `Get help` on errors; no store support
URL; no §7 loop. See the adoption issue.

## Telemetry

[The telemetry standard](../standards/telemetry.md). **Host exception:** site
analytics are self-hosted Umami on the Brazil node, and all data stays there
(ADR 0098). The privacy page, the register and the iOS privacy manifest agree on the
server growth events (bipe-web#146, bipe-shared#577). Not migrated: ADR 0199
is not built; no `/api/diagnostics`. See the adoption issue.

## Operations

[The operations standard](../standards/operations.md). **Host exception:**
backups go to Magalu `br-ne1`, not R2, because data stays in Brazil. Bipe is
the reference for the inventory, the restore test, the uptime check and the
DNS file. Not migrated: no scheduled restore test (bipe#218); the `age`
identities have no second holder; `auto-deploy.sh` sends no alert; the cost
and uptime scripts mail on their own instead of a digest; the cost job runs
on the laptop. See the adoption issue.

## Privacy

[The privacy standard](../standards/privacy.md). Bipe's register (`bipe-shared/product/data.json`) is the reference. **Open decision:** the controller until the ADR 0302 entities exist. Not migrated: no `## Data Safety`; `encarregado` is null; no response time; `data.json` date and meta text differ. See the adoption issue.

## House documents

[The house standard](../standards/house.md). Not migrated: repo stubs (`positioning`, `icps`, `landscape`, `growth`, `social`, `vs-whatsapp`, `strategy`) say "Moved to Starlings" and `product/appstore.md` still cites one; the workspace was not readable from this audit. See the adoption issue.

## Questions

Workspace: `bipe` (bipe.starlings.work). When the run mirrors a question
to the workspace, it sets `default_by`. Extra question cases: money movement or identity proof (Pix, CPF, CNPJ,
attestation). A decided question becomes an ADR (claim the number as in
`docs/adr/README.md`).

## Report

Workspace `bipe`. Fallback: the file in the block (standard §13). Questions
stay on their issues in every case. Default chosen 2026-12-04 (factory#106): the file, not a comment on
`bipe-chat/bipe`, because the old playbook named no issue for it. mz can
overrule.

## Budget

6 issues or 3 hours. One track.

## Model floor

- App code (bipe-app, bipe-web, bipe-api, bipe-business): `model:standard`
  at least. CI is the only gate, so a small model gets no local check.
- `model:deep`: any bipe-shared change (lockstep, generated files in the
  sibling repos), end-to-end encryption and keys, sign-in and account
  moves, Pix and billing, age assurance, and API migrations.
- `model:small` only for docs in `bipe-chat/bipe`.

## Intake

Follow [the intake standard](../standards/intake.md). The sources are the `intake` field above. The public code repos (`bipe-app`, `bipe-web`, `bipe-api`, `bipe-shared`) take issues. They are stray: the run transfers them to `bipe-chat/bipe`. Collaborators with the triage role file in `bipe-chat/bipe` directly. Screenshots go through `desktop-triage`, hourly on mz-mini. The support DM and `Report a problem` reach the `bipe` inbox, which a run cannot read yet.

## Never

- Portuguese UI copy without the humanizer skill.
- Element code or a port from the forks (ADR 0274).
