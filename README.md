# factory

The house standards for the software factory: how agents and people build,
log and ship the apps. One rule lives here once. App repos follow it and
vendor the tools.

These are the rules behind the apps on
[michellzappa.com/apps](https://www.michellzappa.com/apps). They're public so
the agents in every repo read the same thing, and so anyone who builds many
apps with agents can see how it works and take what fits. The background is in
[The code was the easy part](https://www.michellzappa.com/blog/app-factory-2026).
Most of the text is written for agents, in plain technical English.

## Run the factory

[RUN.md](RUN.md) is the procedure of a factory run, step by step, for any
harness. [standards/factory.md](standards/factory.md) holds the rules.
[ops/harnesses.json](ops/harnesses.json) maps the tiers to the models of
each harness. [ops/schedule.json](ops/schedule.json) says when each run
starts. [INTAKE.md](INTAKE.md) is the intake job: it moves app work
from Septena into the trackers as issues, several times a day.
[GM.md](GM.md) is the weekly GM job: it reads live venture state against
the constitution, sweeps stale noise, files next week's issues and posts one
Board Packet.

## The end state

The standards describe the end state for every app the house builds. Each
target's playbook lists what it does differently today, and its adoption
issues are the gap. [docs/adoption.md](docs/adoption.md) shows where each app
stands, by tier: service, client, object, team.

## Map

[MAP.md](MAP.md) lists every practice the apps share, where it lives today,
which app does it best, and the order we turn them into standards.

## Standards

| Standard | What it covers |
|---|---|
| [floor](standards/floor.md) | What every app meets: each repeatable thing has one rule, one shared copy and a check that fails. |
| [release](standards/release.md) | How a build reaches people: one Android path to Google Play, with no stored key, and a stable signature for locally installed Mac apps. |
| [changelog](standards/changelog.md) | One file per visible change, the gates, where people read it. |
| [feature-map](standards/feature-map.md) | One file says what each surface does: `features.json`, the status per surface, the gap list, generated `FEATURES.md`. |
| [every-platform](standards/every-platform.md) | A change ships on every surface in one pass: name the surfaces, one PR or linked PRs, shared logic once, the parity gate, a new-app checklist. |
| [first-run](standards/first-run.md) | What a person sees first: what the app is, worked examples, questions that set something up. |
| [languages](standards/languages.md) | A language is a market: one source for the words, the parity check, the study per market, the review mark. |
| [haptics](standards/haptics.md) | Mobile haptics carry meaning: one vocabulary of events, modern APIs, when to play and when not, the check. |
| [factory](standards/factory.md) | The factory run: issues, milestones, work, merge, report. |
| [autonomy](standards/autonomy.md) | Reversibility tiers (Tier 0, Tier 1, Tier 2), anti-trivia rules, expiry sweeps, portfolio cadence and venture constitutions. |
| [verification](standards/verification.md) | Machine-first verification (`verify:auto` vs `verify:human`), independent verification receipts, deploy checks and exit tests across Septena, factory and org work. |
| [intake](standards/intake.md) | Every place work arrives ends in one tracker: the sources per target, stray issues on code repos, outside authors, security reports, closing the loop. |
| [minis](standards/minis.md) | Interactive in-app mockups on the sites: data, script, checks, captures. |
| [alerts](standards/alerts.md) | Which failures warn mz, how often, and what a warning says. |
| [versioning](standards/versioning.md) | One version file, the build number, the release cut, tags. |
| [store](standards/store.md) | Store listings as files, panels from captures, notes from the changelog, upload tools, who submits. |
| [ratings](standards/ratings.md) | Unfiltered native store rating prompts: no sentiment gates or 5-star copy, modern APIs, pacing defaults, the check. |
| [gates](standards/gates.md) | What every repo checks before code lands, and where: one verify command, hooks, CI shape. |
| [site](standards/site.md) | The marketing site: static build, Cloudflare, app data at build, checks, twins and `llms.txt`, help. |
| [feedback](standards/feedback.md) | Support from inside the app: one door, diagnostics off by default, the app backend, the Starlings inbox, replies and fix notices. |
| [telemetry](standards/telemetry.md) | Usage, site analytics and crash diagnostics: server events first, one event registry, no third-party SDK, retention enforced. |
| [operations](standards/operations.md) | Backups with a restore test, the outside uptime check, the deploy check, cost watch, runbook, DNS file. |
| [privacy](standards/privacy.md) | The data register, policy and terms, deletion and export, data requests, store privacy answers, the controller per brand. |
| [stack](standards/stack.md) | House defaults: web, backend, Apple, hosting, site analytics, media; prefer platform primitives. |
| [aeo](standards/aeo.md) | Answer engine optimization: how a public product measures and improves how AI assistants recommend, cite and describe it. |
| [house](standards/house.md) | The house documents in each product's Starlings workspace: voice, design, positioning, competitors, social, research; the correction loop; claims follow feature status. |

## Targets

The apps that follow these standards. Each target playbook holds only what is
different for that app.

| Target | Repos | Playbook |
|---|---|---|
| Starlings | envisioning/starlings | [targets/starlings.md](targets/starlings.md) |
| Septena | septena/septena, septena/site | [targets/septena.md](targets/septena.md) |
| Bipe | bipe-chat/bipe and its code repos | [targets/bipe.md](targets/bipe.md) |
| Headroom | michellzappa/headroom | [targets/headroom.md](targets/headroom.md) |
| WERK | michellzappa/werk | [targets/werk.md](targets/werk.md) |
| Envisioning | envisioning/envisioning.com, envisioning/vox-silici and the code repos core, foresight-skill, hindsight | [targets/envisioning.md](targets/envisioning.md) |
| Cargo | michellzappa/cargo | [targets/cargo.md](targets/cargo.md) |
| Toda Palavra | michellzappa/toda-palavra | [targets/todapalavra.md](targets/todapalavra.md) |
| Dry | michellzappa/dry | [targets/dry.md](targets/dry.md) |

The Envisioning team's other repos (Core, Signals, Research and the client
projects) follow [envisioning/factory](https://github.com/envisioning/factory).
It adopts these standards by link and adds its lanes: who decides in each repo.

## Tools

- `tools/floor.mjs [--target <name>] [--repo <owner/name>] [--strict]`: check
  every factory repo against the floor. It reads GitHub, so it needs no
  checkout. See [standards/floor.md](standards/floor.md).
- `tools/play.mjs upload <package> <aab> <track>`: put a signed bundle on a
  Play track. `.github/workflows/play-release.yml`, the shared release
  workflow, runs it. See [standards/release.md](standards/release.md).
- `tools/changelog.mjs`: check, gate, list and release the changelog. See
  [standards/changelog.md](standards/changelog.md).
- `tools/features.mjs`: check, render and list the gaps of the feature map, and
  gate a PR on parity. See [standards/feature-map.md](standards/feature-map.md)
  and [standards/every-platform.md](standards/every-platform.md).
- `tools/version.mjs`: version, build number, the odometer, xcconfig and
  Gradle output, release green. See
  [standards/versioning.md](standards/versioning.md).
- `tools/ratings.mjs --check`: fail on raw store review APIs outside a
  `RatingPrompt` file or deprecated `SKStoreReviewController` anywhere. See
  [standards/ratings.md](standards/ratings.md).
- `tools/sync.mjs <app repo> [--lib <dir>]`: copy the tools into
  `vendor/factory/` of an app repo, and with `--lib` the runtime library
  `lib/*.ts` into `<dir>`. `--check` says whether the copy is current.
- `tools/adoption.mjs --write`: regenerate the standards x apps table in
  [docs/adoption.md](docs/adoption.md) from GitHub issues.
- `tools/factory-state.mjs <target> [--report-skeleton]`: load a target's
  state and pick the work (factory §5, §7) as JSON. It reads the
  `json factory-target` block of `targets/<target>.md`. It runs from this
  repo, so `sync.mjs` does not vendor it.
- `tools/ledger.mjs append | report [--reviews]`: the run ledger, one line per issue
  attempt or review verdict, and the table per model tier or reviewer. The ledger lives on mz-mini in
  `~/.factory/ledger/`. See [standards/factory.md](standards/factory.md) §8.
- `tools/blast-radius.mjs <repo> <pr> [--label]`: score a PR `low`,
  `medium` or `high` from its diff and the target's `riskPaths`, and set the
  `risk:*` label. The score picks the merge policy. See
  [standards/factory.md](standards/factory.md) §9, Risk.
- `tools/review.mjs <repo> <pr> --issue <tracker>#<N> --author <harness>:<model>`:
  the independent reviewer. It picks another model, gives it only the diff,
  the spec and `AGENTS.md`, and posts pass or the findings on the PR. See
  [standards/factory.md](standards/factory.md) §9, Review.
- `tools/run-guard.mjs start | status | extend | gate`: the guard of a run. It
  holds the budget and the limits per issue, keeps build sessions from
  waiting, and asks for a green gate before a review. A harness calls it
  through `tools/guard-hook.sh` before each tool call. See
  [standards/factory.md](standards/factory.md) §10, Guard.
- `tools/merge.mjs <repo> <pr>`: the one way a run merges a PR. It refuses a
  red check, a failed or old review, and a risk that needs mz. See
  [standards/factory.md](standards/factory.md) §9.
- `tools/deploy-check.mjs <repo> [--expect <sha>] [--revert --issue <tracker>#<N>] [--dry-run]`:
  after a merge and its deploy, check that each health URL in the target's
  `deployCheck` answers 200 and reports the commit. On a failure, `--revert`
  reverts through the ship path. `stamp <file>` writes the build commit.
  See [standards/factory.md](standards/factory.md) §9, Deploy check.
- `tools/evals.mjs harvest | run | report`: replay merged issues to test
  models and tiers. Public cases in `evals/cases/`, private ones on
  mz-mini. See [standards/factory.md](standards/factory.md) §14.
- `tools/targets-lint.mjs [--live]`: check that every target playbook has
  the same sections and `factory-target` fields, and that the standard and
  RUN.md name no harness-only tool. `--live` also checks the labels of each
  tracker and that each issue repo's `AGENTS.md` points at the factory and its
  playbook. CI runs the offline part.
- `tools/factory-cron.mjs [--status | --run <t> | --start <t> | --dry-run [--harness
  <h>|all] | --install | --pause | --resume | --check]`: the scheduler of the
  factory runs, on mz-mini and on each machine a run names in `host`. It reads [ops/schedule.json](ops/schedule.json)
  and builds each command from [ops/harnesses.json](ops/harnesses.json). See
  [standards/factory.md](standards/factory.md) §13.
- `lib/app-intake.ts`: the Starlings app channel (sign, verify, validate) for
  app backends. See [standards/feedback.md](standards/feedback.md) §4.
- `lib/service-jwt.ts`: ES256 and RS256 service JWTs from a PEM key (App Store
  Connect, APNs, Google service account). See
  [docs/shared-code.md](docs/shared-code.md) §5.
- `services/support`: the one support backend of the small apps. It forwards
  to Starlings HQ and brings the replies back. See
  [services/support/README.md](services/support/README.md).

[docs/shared-code.md](docs/shared-code.md) says which logic the apps share,
where it lives (this repo's `lib/`, `services/` and `tools/`, or the HouseKit Swift
package), and the backlog.

Tools use Node built-ins only; `lib/` uses Web Crypto and `fetch` only. Run
the tests with `node --test tests/*.test.mjs` and the typecheck with
`npx -p typescript@5.9 tsc -p tsconfig.json`.

## Change a standard

1. Open a PR here. CI runs the tests.
2. When it merges, sync every app repo that the change touches, one PR each.
3. A change that breaks the file format migrates every repo in the same round.
