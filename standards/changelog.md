# Changelog standard

Every app in the house keeps its changelog the same way. This standard says
how. The tool is [`tools/changelog.mjs`](../tools/changelog.mjs). Each app repo
vendors it into `vendor/factory/` and sets its own rules in
`changelog/config.json`.

## 1. One file per visible change

- A change that a person can see or do in the app gets one file in
  `changelog/updates/`. Two changes are two files.
- A change that nobody sees needs no file. Examples: a refactor, a test, CI,
  docs, a script, generated code.
- The session that makes the change writes the file, in the same pull request.
- Nobody edits a generated file (`CHANGELOG.md`, a site's JSON, an in-app
  bundle). The tool writes them from the update files.

## 2. The file

Name it `YYYY-MM-DD-slug.md`. Use today's date and a slug that no other
session will pick. The issue or PR number helps: `2026-12-01-412-export.md`.

```markdown
---
id: 2026-12-01-412-export
date: 2026-12-01
kind: new
platforms: [ios, ipad, mac]
refs: [septena#412]
---

**You can export a project as Markdown.** Open the project menu and choose
Export. The file keeps the sections and the notes.
```

| Field | Rule |
|---|---|
| `id` | The file name without `.md`. |
| `date` | The day you write the file, `YYYY-MM-DD`. It matches the file name. |
| `kind` | `new`: a person could not do it before. `improved`: it works or reads better. `fixed`: it was broken. `removed`: it is gone. |
| `platforms` | One or more of the house names: `ios`, `ipad`, `mac`, `watch`, `tv`, `vision`, `web`, `android`, `windows`, `linux`, `firmware`. The repo config lists the subset it ships. |
| `refs` | Issues, PRs and ADRs: `repo#12`, `adr-0123`. `[]` when there are none. |
| `area` | Only in a repo whose config has areas. One area from the repo's list. |
| `version` | Never written by a session. The release step writes it (`--stamp`) in a repo that stamps versions. |

A repo can declare more fields in its config (`build`, `commit`, `feature`).

## 3. The words

- The body starts with a bold headline. The headline says what changed, as a
  person sees it: "**Export a project as Markdown.**", not "Add exporter".
- After the headline, at most a few short sentences: what a person notices,
  and where.
- Plain English. Active voice. No internal paths, code names, issue numbers in
  the text, or people's names.
- No em dashes. The changelog is public copy.
- Run the headline through the humanizer skill.
- No `- ` list marker. The tool adds the bullets.

## 4. The gates

Every app repo runs these. They are not optional.

1. **Format.** `node vendor/factory/changelog.mjs --check` runs in CI and in
   the pre-commit hook. It refuses a malformed file and a vendored tool that
   someone edited by hand.
2. **Coverage.** `node vendor/factory/changelog.mjs --require <base>` runs on
   every pull request (or in the land queue when the repo has no PRs). It
   fails when the change touches app code (`appPaths` in the config) and adds
   no update file. The line `Changelog: none` in the PR description or in a
   commit message opts out, for a change nobody sees.
3. **Release.** A release reads its notes from the tool: `--notes <version>`,
   or `--notes next --plain` for App Store, TestFlight and Play text. A
   release with no updates fails. A release never ships notes that someone
   typed into a store form.
4. **Staleness.** Each factory run calls `--behind`. It lists the commits that
   touch app code after the newest update. The run writes the missing updates
   or reports why it did not.

## 5. Where people read it

- **In the app, on every platform it ships.** Settings › About ›
  Version history, or the nearest place on that platform. It is a native
  screen from the bundled JSON (`--json`), or it opens the public page.
- **On the web.** The product site renders `--json`. Newest first. Readers can
  filter by kind and platform.
- **In the store.** Release notes come from rule 4.3.

## 6. Versions

The update file never decides its version. The repo's release model does,
and the config says which one:

- `"version": "stamped"`: the release step runs `--stamp <version>`, which
  writes the version into every update that has none. Updates without a
  version show as "Next release".
- `"version": "none"`: the repo derives the version from somewhere else (a
  build number, a release tag) or shows dates only.

## 7. Config

`changelog/config.json` in the app repo. Every key is optional.

| Key | Meaning |
|---|---|
| `platforms` | The house platforms this repo ships. |
| `strictFrom` | `YYYY-MM-DD`. Updates from before this day need only a valid structure. Use it for history from before the standard. |
| `area` | `required`, `optional` or `none`. |
| `areas` | The allowed areas. Omit it when the repo checks areas itself. |
| `version` | `stamped` or `none`. |
| `extraFields` | More front matter keys, for example `["build", "commit"]`. |
| `legacyIdPattern` | A regex for ids from before the standard. |
| `public` | `true` by default. Turns on the em dash check. |
| `appPaths` | `{ "ios": ["ios/"], ... }`: the code a person sees, per platform. |
| `ignorePaths` | Regexes for paths inside `appPaths` that nobody sees (tests, generated code). |
| `skipTitle` | A regex for PR titles that need no update, for example generated PRs. |

## 8. Changing this standard

Change it in this repo with a pull request. Then run `tools/sync.mjs` against
each app repo and open one PR per repo. A change to the file format needs a
migration in every repo in the same round.
