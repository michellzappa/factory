# Feature map standard

Every app in the house keeps one file that says what each surface does. This
standard says how. The tool is [`tools/features.mjs`](../tools/features.mjs).
Each app repo vendors it into `vendor/factory/`.

## 1. Why

An app ships on more than one surface: an iPhone app, a Mac app, a web app, a
command line. Features drift between them. A feature lands on one surface and
the others fall behind, and nobody sees it. One file lists every feature and
the state of each feature on each surface. A gap is then a row in a table, not
a surprise.

The feature map is also the "product facts file" of
[house.md](house.md) §3. Sites, store text and docs claim a feature only as
far as this file says it ships.

## 2. The file

`features.json` sits at the repo root. A repo can set another path in
`features.config.json` (`{ "file": "...", "output": "..." }`).

```json
{
  "surfaces": [
    { "id": "mac", "name": "Mac", "job": "Run the app. Every setting." }
  ],
  "features": [
    {
      "id": "watchlist",
      "name": "Watchlist",
      "area": "Library",
      "owner": "CargoRemoteKit, CargoTitleState",
      "surfaces": { "mac": "ships" },
      "notes": "Optional.",
      "refs": ["myapp#12"]
    }
  ]
}
```

**Surfaces.** One entry per place a person uses the app.

| Field | Rule |
|---|---|
| `id` | Lower case kebab. Use the house platform names from [changelog.md](changelog.md) where they fit: `ios`, `ipad`, `mac`, `watch`, `tv`, `vision`, `web`, `android`, `windows`, `linux`, `firmware`. Add tool surfaces when the app has them, for example `cli` and `mcp`. |
| `name` | The name a person reads. |
| `job` | One sentence: what this surface is for. The job decides which features belong on it. |
| `paths` | Optional. Path globs of the code of this surface, for the parity gate of [every-platform.md](every-platform.md) §5. `**` crosses folders, `*` does not. |

**Features.** One entry per thing a person can do.

| Field | Rule |
|---|---|
| `id` | Lower case kebab. Unique. Never reuse an id. |
| `name` | What a person calls it. |
| `area` | The group in `FEATURES.md`. One table per area. |
| `owner` | Optional. The shared code path or module that holds the rule. |
| `surfaces` | Required. One status for every surface in the file. |
| `notes` | Optional. One short sentence. |
| `refs` | Issues, as `repo#12`. Required when any surface is `partial` or `planned`. |

**Status values.**

| Status | Meaning |
|---|---|
| `ships` | The surface has the feature, released or on the main branch. |
| `partial` | The surface has part of it. An open issue says what is missing. |
| `planned` | The surface will get it. An open issue tracks it. |
| `no` | Not on this surface, by design. The surface job excludes it. |

## 3. The rules

- A pull request that adds, removes or changes a feature on a surface updates
  its row in the same pull request.
- A new feature names its surfaces from the surface jobs. Read each job, then
  pick `ships`, `planned` or `no` for each surface. Never leave a surface out.
- `no` is a design choice, not a backlog item. When the job changes, change
  the rows.
- `partial` and `planned` link an open issue. Close the issue and change the
  status in the same pull request.
- Nobody edits `FEATURES.md` by hand. The tool writes it.
- No em dashes in names and notes. `FEATURES.md` can be public.

## 4. The gates

1. **Format.** `node vendor/factory/features.mjs --check` runs in CI. It
   fails when the file is not valid JSON, breaks the schema, has a duplicate
   id, lacks a status for a surface, has a `partial` or `planned` feature
   with no ref, or when `FEATURES.md` differs from what `--write` makes.
2. **Render.** `node vendor/factory/features.mjs --write` renders
   `FEATURES.md`: the surface jobs, then one table per area with one column
   per surface. The marks are `✓` ships, `◐` partial, `○` planned, `–` no.
   A legend closes the first section.
3. **Gaps.** `node vendor/factory/features.mjs --gaps` lists every `partial`
   and `planned` cell with its refs. The factory run and the milestone review
   read it ([factory.md](factory.md) §4 and §7).

## 5. Changing this standard

Change it in this repo with a pull request. Then run `tools/sync.mjs` against
each app repo and open one pull request per repo. App repos never edit
`vendor/factory/`.
