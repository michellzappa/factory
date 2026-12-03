# Versioning and the release cut: the house standard

Status: standard, 2026-12-01. Source: Starlings `VERSION`,
`scripts/version-env.sh`, `scripts/cut-release.sh`,
`scripts/check-release-green.mjs` and `docs/agents/areas/release.md`
(the version belongs to the release, decided by mz on 2026-10-01). Also
Headroom `scripts/bump-version.sh` (stamp with the house tool), Bipe ADR 0227
(the odometer) and Septena `docs/VERSIONING.md` (one version on every
platform).

Writing code and shipping it are two jobs. The version belongs to shipping.
A session writes code and changelog updates. The release cut gives them a
version. Nothing else changes the version.

Each target playbook in [`../targets/`](../targets/) states where its app
differs and why. A difference that is not in the playbook is a bug.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

| Term | Meaning |
|---|---|
| Version | The number people see: `CFBundleShortVersionString`, Android `versionName`, the web footer. Format in §2. |
| Build number | The integer that orders builds: `CFBundleVersion`, Android `versionCode`. Rule in §3. |
| Version file | The one file that holds the version. |
| Release cut | The one script that gives the waiting updates a version, checks the commit, tags it and ships it (§5). |
| Release commit | The commit the cut makes: `chore: release X.Y.Z`. |
| Waiting update | A file in `changelog/updates/` with no `version` field. |
| Green | Every required check on the commit has finished and concluded `success`. |

## 2. One version file

- **One file per repo: `VERSION` at the repo root.** *(Starlings.)* It holds
  one line, the version, and a newline. Nothing else.
- Every platform reads the version from this file: Apple targets, Android,
  web, the host, the firmware. No second copy is written by hand. A
  generated copy (an xcconfig, a Gradle property, a JSON file for the site)
  is gitignored or generated in CI.
- **Format: `MAJOR.MINOR.PATCH`. Minor and patch are one digit each.** Major
  has any number of digits. *(Starlings, Headroom, Bipe.)*
- **A release is one step of the odometer:** `1.0.8` to `1.0.9`, `1.0.9` to
  `1.1.0`, `1.9.9` to `2.0.0`. Never `1.0.10`.
- The version counts releases. It does not judge the size of a change. No
  SemVer judgment.
- mz can name a higher version for one release (a launch, a `1.0.0`). The
  cut takes it as `--version X.Y.Z`. It must be higher than the current one.
  Default: the cut takes the next odometer step.
- Between releases the version file holds the last released version. The
  build number tells two commits apart.
- A check refuses a malformed version: the version script (§3) and the
  pre-commit hook.

## 3. The build number

- **Build number = `git rev-list --count HEAD`.** *(Starlings, Headroom,
  Septena.)* It is the same on every machine and in CI. Nobody writes it.
- **Refuse a shallow clone.** A shallow clone counts only the commits it
  has and gives a wrong, lower number. CI checks out with `fetch-depth: 0`.
- **One shared tool prints both numbers: `vendor/factory/version.mjs`**,
  vendored by `tools/sync.mjs` ([shared code](../docs/shared-code.md)).
  Flags: none (`X.Y.Z+N`), `--json`, `--env`, `--next`, `--check [X.Y.Z]`,
  `--xcconfig <path>`, `--gradle`, `--green <sha>`. It refuses a shallow
  clone and a malformed version. Every build and release script calls it.
  Nothing else reads `VERSION` or counts commits.
- `scripts/version-env.sh` may stay as a thin wrapper that calls the tool
  (for shell `source`). It holds no version logic of its own. *(Starlings
  and Headroom each wrote their own; the two copies differ in 174 lines.)*
- Apple: `version.mjs --xcconfig Version.xcconfig` writes a **gitignored**
  `Version.xcconfig` with `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION`.
  `Info.plist` keys are `$(MARKETING_VERSION)` and
  `$(CURRENT_PROJECT_VERSION)`, never literals. `project.yml` does not set
  them. The values are strings.
- Never rewrite a tracked file with the build number. A tracked number
  conflicts between parallel sessions.
- Android: `versionCode` is the build number and `versionName` is the
  version, both from `version.mjs --gradle`.
- The app and all its extensions (widgets, watch, share extension) carry the
  same two numbers. App Store validation refuses an archive where they
  differ.

## 4. Who changes the version

- **Sessions and factory runs never change the version.** They do not edit
  `VERSION`, `CHANGELOG.md` or a generated release file, and they do not
  write `version:` in an update (changelog standard §2).
- **Only the release cut changes the version file**, in the release commit.
- The pre-commit hook refuses a change to `VERSION` unless the cut sets its
  release variable for that one commit. *(Starlings: `MEET_RELEASE=1`.)*
- Agents never tag and never run the cut, unless mz says so in that
  conversation, or the target playbook names a standing rule that allows it
  (Starlings: the land queue on mz's Mac).

## 5. The release cut

One script per repo: **`scripts/cut-release.sh`**. *(Starlings.)* It does
every step of a release, in this order:

0. **Assign the version.** When waiting updates exist on `origin/main`: take
   the next version (§2), write `VERSION`, run
   `node vendor/factory/changelog.mjs --stamp X.Y.Z`, regenerate
   `CHANGELOG.md`, and commit the result as `chore: release X.Y.Z`. Push it
   and wait for its checks.
1. **Check green.** Refuse the commit unless it is green (§6).
2. **Build, sign, notarize** every artifact from that commit.
3. **Tag** `vX.Y.Z` on that commit, annotated, and push the tag. Only after
   step 2 passed, so a failed build leaves no tag.
4. **Publish**: the direct download (versioned path first, then `latest`),
   the GitHub Release, the update feed (Sparkle), then the stores
   (TestFlight, App Store, Play).

Rules for the script:

- **It refuses a release with no waiting updates.** The updates are the
  release notes. Release notes come from
  `node vendor/factory/changelog.mjs --notes X.Y.Z` (GitHub) and
  `--notes X.Y.Z --plain` (store text). Never typed into a store form.
- **It is rerunnable.** A release commit with no tag ships on the next run.
  A tag with no GitHub Release resumes from the tag. A finished release with
  no waiting updates stops with exit 0 and says so.
- **It ships the release commit,** not whatever `main` has become since. The
  changelog section describes that commit.
- **`--dry-run`** says what would ship and changes nothing.
- **Preflight before step 0.** It checks every credential the release needs
  (signing identity, notarization, store API keys, upload buckets). A
  failed preflight changes nothing and exits 3, so a caller can retry on a
  timer.
- **It works in a throwaway worktree** at `origin/main`. The checkout that
  starts it can be dirty.
- **A failure after publishing on one platform** says which platforms
  shipped and gives one flag that retries the rest. *(Starlings: `--ios`.)*
- When `main` refuses direct pushes, step 0 opens a pull request with the
  release commit, waits for its checks, merges it, and continues with the
  merged commit on `main`. Default: squash merge, branch name of the repo's
  allowed prefix.
- The script can hand steps 2 to 4 to a CI workflow that the tag starts.
  The workflow then refuses a tag that does not match `VERSION`.
- One script, not one per platform. A platform script (`release-macos.sh`,
  `build-ios.sh`) is a step that the cut calls. It does not tag or choose a
  version on its own.

## 6. Refuse a red commit

- The cut refuses a commit that is not green. A missing check or a check
  that still runs is not green.
- The newest run of each required check counts. A rerun that passed replaces
  a failure.
- One helper decides: `vendor/factory/version.mjs --green <sha>`, exit 0
  when green. *(From Starlings `check-release-green.mjs`.)* It reads
  `gh api repos/<repo>/commits/<sha>/check-runs`. `release.json` at the repo
  root names the checks in `requiredChecks`: the deploy of a production
  service from `main`, or the CI workflow when nothing deploys. Every
  required check must be green.
- `--allow-red` ships anyway and prints a warning. It is for an emergency,
  and only mz decides to use it.
- A resume from an existing tag skips the check. The tag was cut after the
  check passed.

## 7. Tags

- One tag per release: `vX.Y.Z`, annotated, on the release commit.
- No tag per platform. Every platform ships the same version from the same
  tag.
- A separate artifact with its own version line (a shared core library, a
  firmware bootloader) uses `<artifact>-vX.Y.Z` and its own version file. The
  target playbook names it.
- Never move or delete a pushed release tag.

## 8. One version on every channel

- The Mac direct download, TestFlight, the App Store, Play, the web and the
  update feed of one release carry the same version and the same build
  number.
- A tester build between releases (TestFlight internal, a device build) can
  ship from any green commit. It carries the last released version and a
  higher build number. When the store has closed that version, cut a release
  first.
- The update feed advertises a version only after its download resolves.

## 9. Checklist for a new app

- `VERSION` at the root, `0.1.0` or the version mz names.
- `node ~/Dev/factory/tools/sync.mjs .` for `vendor/factory/version.mjs`;
  build scripts call it.
- Gitignored generated version files. `Info.plist` and Gradle read the
  generated values.
- `changelog/config.json` with `"version": "stamped"`.
- A pre-commit hook that refuses a change to `VERSION` outside the cut.
- `release.json` with the app's `requiredChecks`.
- `scripts/cut-release.sh` with `--dry-run`, preflight, the steps in §5 and
  the rules in §6.
- CI checkouts with `fetch-depth: 0`.
- A `Release` section in the repo's agent docs that links this standard and
  says who may run the cut.
- A line in the target playbook for each difference from this standard.

## 10. Changing this standard

Change it in this repo with a pull request. File one issue per app repo that
the change touches.
