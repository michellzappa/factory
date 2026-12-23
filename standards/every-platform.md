# A change ships on every platform

Status: standard, 2026-12-04. Source: Bipe (ADR 0031, platform lockstep, and
`docs/platform-parity.md`), and the Cargo failure of December 2026
(cargo PRs #184, #191, #197 and the "Title logic" section of its `AGENTS.md`).

An app ships on more than one surface: iPhone, iPad, Mac, Apple TV, Android,
web, Windows, a command line. A change that lands on one surface and not on
the others is a bug, even when each surface works alone. This standard says
how a change reaches every surface in one pass. It builds on the feature map
([feature-map.md](feature-map.md)).

Write rules for agents in ASD-STE100 technical English.

---

## 1. Why

- **Bipe is best today.** One repo holds iOS and Android. One PR covers both
  (ADR 0031). Shared rules live in `bipe-shared` and are generated into each
  app. A feature has one ledger row per surface (`parity.json`). A difference
  that is not written down is a bug.
- **Cargo shows the failure.** Menus, title page buttons, the connection
  toast and the visibility rules each existed once per platform. They drifted:
  the same title had a different menu on Mac, iPhone and Apple TV. The fix
  moved the names, the order and the rules into one package
  (`CargoRemoteKit`: `CargoTitleMenu`, `CargoTitleState`,
  `CargoTitleVisibility`, `CargoLinkProbe`). Each app now only renders them.
- **Iterating per platform costs more than doing it once.** "iOS first,
  the others later" made Bipe a backlog that Android closed by reading iOS
  diffs.

## 2. Name the surfaces

- A feature names its surfaces from the surface jobs in `features.json`.
  Read each job. Then set `ships`, `partial`, `planned` or `no` for every
  surface. Never leave a surface out.
- `no` means the job of that surface excludes the feature. Write why in
  `notes` when the reason is not clear from the job. A `no` is a design
  choice, not a gap.
- A feature without a row in `features.json` is not finished.

## 3. One PR, every surface

A pull request that adds or changes a feature changes every surface that
`features.json` marks `ships` or `partial` for it, in the same pull request.

- **Same repo.** One PR holds the changes for all surfaces and the row update.
- **Different repos** (an API repo and two app repos, for example). Open one
  PR per repo. Each PR body links the others. Merge them in this order: the
  shared source first (contract, registry, shared package), then the clients.
  Do not merge a client before its source. The last PR to merge closes the
  issue.
- **A surface cannot follow now.** The PR sets that cell to `partial` or
  `planned` and lists an open issue in `refs`. The issue says what is missing
  and why it waits. Never leave a surface silently behind: a `ships` cell
  that is not true is a lie in the feature map and on the site
  ([house.md](house.md) §3).
- **A new surface** that the PR does not build is `planned` with an issue,
  never absent.
- The issue or spec of a feature lists one checkbox per surface. It closes
  when every box is ticked or says `no` with a reason (ADR 0031 rule 1).

## 4. Shared logic lives once

The rule: code that decides what a person sees or can do is written once. A
surface only renders it.

- Names, order, grouping and rules of user-visible actions come from one
  source. This covers menus, buttons, labels of states, empty states, error
  and connection messages, and what a list shows or hides.
- The source is one of:
  - a shared package in the app's language (Cargo: `CargoRemoteKit`; Bipe:
    `BipeKit` and the Gradle module `libraries/bipe`);
  - a registry file, generated into each platform (Septena `registry/`,
    Bipe `bipe-shared`);
  - the server, when the answer can come in the response (Cargo computes
    `CargoTitleState` once in the resident and serves it).
- A surface never copies a rule. A copy is allowed only when a tool
  generated it, and a drift check proves it ([gates.md](gates.md)). Where a
  surface cannot import the source (another language), the source has test
  vectors that every port runs.
- Maths and rules that every surface needs in its own language (Swift,
  Kotlin, JavaScript) follow four steps. [WERK]
  1. **Golden cases.** Worked examples in JSON, with the expected result.
     Every port runs all of them. A change to the maths changes a case in
     the same commit. Never edit an expected value only to make a test pass.
  2. **Seeded random cases.** One port writes the results of many random and
     hostile inputs. The other ports must match, errors included. A bug that
     this finds becomes a golden case.
  3. **Screens from a spec.** When many screens have the same shape, one JSON
     file says which fields, choices and result rows each one has. Each
     surface has one renderer. A new field then needs no screen code.
  4. **Generators with `--check`.** Ranges, strings, icons and colours are
     generated for each surface, and the gate fails on a stale file.
- A surface may add an action only that surface can run. It passes it to the
  shared menu as a supplied item. It never names a shared action itself.
- Companion surfaces read the same source. A watch app, a widget, a
  complication, an extension and a desk device take list names, icons,
  order, empty states and action words from the source, never from their
  own literals. The companion only binds source IDs to its own routes and
  verbs. When a companion cannot compile the source, its host app or the
  server sends it the values.
- A setting that changes what a companion shows is marked for that surface
  in the source (Septena: `watchos` in a key's `platforms` in
  `registry/settings.json`). The host app sends every marked setting in one
  payload, and sends it again when a value changes. Never wire one setting
  at a time: the next setting then gets forgotten.
- The reader check of a generated source scans the sources of every
  surface, companions included. A companion that is not scanned drifts
  without a failing check.
- Put a new generic helper in the house homes of
  [docs/shared-code.md](../docs/shared-code.md) before you write a copy in an
  app.
- Name the owner in `features.json` (`owner`): the module that holds the
  rule. A reviewer then knows where a change belongs.
- Write each deliberate difference between two surfaces down, with a reason,
  in the app's docs. A difference that is not written down is a bug (ADR 0031
  rule 7).

## 5. Gates

1. **Map format.** `node vendor/factory/features.mjs --check` runs in CI
   ([feature-map.md](feature-map.md) §4).
2. **Parity gate.** `node vendor/factory/features.mjs --pr <base>` runs in CI
   on pull requests. It reads the changed files (`git diff <base>...HEAD`)
   and the PR body from `$PR_BODY` (or `--body-file <file>`). It fails when:
   - the diff touches the files of a surface (its `paths` in
     `features.json`), and
   - `features.json` is not in the diff, and
   - the PR body has no line `Parity: none`.

   The error names the surfaces it found. The fix is to update the feature
   rows and run `--write`, or to add `Parity: none` to the PR body. Use
   `Parity: none` for a change that is not a feature: a bug fix, a refactor,
   a copy fix, a dependency bump. The gate also prints the surfaces with
   `paths` that the PR did not touch, as a hint. It never fails on those.
3. **Paths.** A surface lists `paths` in `features.json`, for example:

   ```json
   { "id": "ios", "name": "iPhone", "job": "...", "paths": ["Sources/CargoIOS/**"] }
   ```

   `**` crosses folders and `*` does not. A surface without `paths` is not
   checked by the gate. Shared code (a package, a registry) is not a surface:
   list it in no `paths`, so a change to the shared source alone does not
   trip the gate.
4. **Gaps.** `node vendor/factory/features.mjs --gaps` lists every `partial`
   and `planned` cell with its issue. The factory run reads it once per run
   ([factory.md](factory.md) §7), and the milestone review checks that each
   issue is open and has a milestone ([factory.md](factory.md) §4). A gap
   with no open issue is a defect: file the issue or change the status.
5. **Review.** A reviewer, human or agent, checks the PR against the feature
   rows: does each `ships` and `partial` surface appear in the diff or in a
   linked PR?

The gate is a hint for honest work, not proof. It cannot see a surface that
the PR should have changed and did not name. The rows in §2 and the review
in 5 carry that part.

## 6. Defaults recorded

- `Parity: none` is a line in the PR body, like `Changelog: none` in
  [changelog.md](changelog.md). Case does not matter.
- The gate looks at surface paths only. It does not parse code to decide
  what a "feature" is.
- The base is the PR base branch, normally `origin/main`.
- Status words follow [feature-map.md](feature-map.md) §2. This standard adds
  none.

## 7. Checklist for a new app

- `features.json` lists every surface with a job, and `paths` for each one
  that has its own code.
- Every feature has a status for every surface.
- Shared logic has one home (package, registry or server) before the second
  surface ships. The first surface already imports it.
- CI runs `features.mjs --check` and `features.mjs --pr`.
- The PR template has a `Parity:` line, or the agent docs say the rule.
- The app's `AGENTS.md` names the shared source and says "a surface only
  renders it".
- A drift check covers every generated file.
- The deliberate differences between surfaces are written down.

## 8. Changing this standard

Change it in this repo with a pull request. Then run `tools/sync.mjs` against
each app repo and open one pull request per repo. App repos never edit
`vendor/factory/`.
