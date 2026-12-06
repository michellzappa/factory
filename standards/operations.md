# Operations: the house standard

Status: standard, 2026-12-03. Source: Starlings (`envisioning/starlings` at
6b4272517: `docs/OPERATIONS.md`, `services/control-plane/src/backups.ts`,
`services/control-plane/src/ops.ts`, `scripts/deploy-fleet.mjs`,
`scripts/write-build-info.mjs`, `scripts/d1-bookmark.mjs`,
`scripts/ensure-mail-routing.mjs`), Bipe (`bipe-chat/bipe-infra` at
846ce5ca0: `docs/backups.md`, `backup-image/bipe-backup.sh`,
`scripts/backup-restore-test.sh`, `scripts/uptime-check.sh`,
`scripts/check-deploy-source.sh`, `scripts/magalu-cost.sh`, `dns.md`;
`bipe-web` at c5a5185: `scripts/auto-deploy.sh`), Septena
(`septena/septena` at 848fb7ce1: `.github/workflows/backend.yml`,
`backend/wrangler.toml`), Headroom (`michellzappa/headroom` at f60c919:
`telemetry/`).

Each rule names the app that does it today, in brackets: **[St]** Starlings,
**[Se]** Septena, **[B]** Bipe, **[He]** Headroom. A rule with no tag is new.
"Decisions" at the end lists each default and the reason.

This standard covers what keeps a production service alive and recoverable:
backups, the outside uptime check, the deploy check, the cost watch, the
runbook and the DNS file. Every failure in this standard is a failure kind
that feeds the app's alert digest ([alerts.md](alerts.md)). Crash and usage
data follow [telemetry.md](telemetry.md). The site's live check follows
[site.md](site.md) §12.

Write rules for agents in ASD-STE100 technical English.

---

## 1. Terms

Use these words and no synonyms:

| Term | Meaning |
|---|---|
| **store** | One place that holds production data: a D1 database, a Durable Object class, a KV namespace, an R2 bucket, a Postgres database. |
| **backup** | A copy of a store, in a place that survives the loss of the store's account or region. |
| **restore test** | A script that restores a backup into a throwaway place and checks counts and checksums. |
| **inventory** | The list of every store in `docs/backups.md`, each in one group: recoverable, made again, not recoverable. |
| **health route** | `GET /health` on each service. It answers 200 with the live commit, or 503. |
| **uptime check** | A check that requests each health route from a host outside the service. |
| **deploy check** | A check that the live commit of each service is the commit on `main`. |
| **failure kind** | One named thing that can fail, counted per day ([alerts.md](alerts.md)). |
| **runbook** | `docs/OPERATIONS.md`: one section per failure kind, with its first read and next step. |

## 2. Every failure is a failure kind

- Backups, the uptime check, the deploy check and the cost watch count
  failure kinds in the app's own store. They do not mail on their own. [St]
- The app's alert digest mails them by the rules in [alerts.md](alerts.md)
  §2: one mail at the start, at most one a day, a recovered line. [St]
- A check that cannot run (a missing token, a missing secret) is a failure
  kind of its own. It never passes in silence. [St] (`deploy_check_skipped`)
- The uptime check is the exception: a service that is down cannot send its
  own digest. The uptime check mails from outside (§4).

## 3. Backups

- Every store is in the inventory, in one of three groups. The inventory
  says what a person loses for each store that is not recoverable. [B]
- A daily scheduled job copies every recoverable store: [St] [B]
  - D1: `wrangler d1 export` to R2, plus a Time Travel bookmark before each
    migration. [St] (`d1-bookmark.mjs`)
  - Durable Objects: each object as JSON to R2. [St] (`backups.ts`)
  - KV: every key and value as JSON to R2.
  - R2: a copy to a second bucket for user files.
  - Postgres or other databases: a dump. [B]
- The backup bucket is not the production bucket. It sits in another region
  or another account. [B] (`br-ne1` for `br-se1`)
- Encrypt a backup that holds user content or keys (`age`). The private key
  has two holders: the mini Keychain and a paper copy that mz keeps. [B]
- A run is complete only when it writes `manifest.json` with the count per
  store. [B]
- Retention: 30 days for data, 60 days for keys. [St] [B]
- A run that fails, or no complete run in 36 hours, counts the `backup`
  kind. [St] [B]
- D1 Time Travel alone is not a backup. It does not survive the loss of the
  account, and Durable Objects, KV and R2 are outside it.

### Restore test

- A script restores the newest backup into a throwaway place and checks the
  counts in `manifest.json` and a sample of checksums. [B]
  (`backup-restore-test.sh`)
- It runs every quarter, after a major upgrade, and before an account move.
  A failure counts the `restore_test` kind.
- `docs/backups.md` records the date and result of the last restore test.
  [B] A restore test older than 120 days counts the `restore_test` kind.
- The admin restore route restores one object from a backup. [St]
  (`POST /api/admin/restore-object`)

## 4. Uptime check from outside

- Each service has a health route. It answers 200 with
  `{ "ok": true, "commit": "<sha>", "built": "<iso time>" }`, or 503 when a
  dependency it needs is down. [St] (`/api/health`, `write-build-info.mjs`)
  [B] [Se] (no commit)
- One uptime check on mz-mini requests every health route of every app every
  5 minutes. A LaunchAgent runs it from the `origin/main` copy. [B]
  (`uptime-check.sh`)
- Two failures in a row mean down. [B]
- Mail: one at down, one `recovered`, and at most one a day while it stays
  down. [B] (start and recovered) Subject: `<App> <service>: down`.
- The list of health routes is a file in the factory repo, one row per
  service. A new service adds its row in the same PR that deploys it.
- When the mini itself is down, no check runs. A GitHub Actions schedule
  checks the mini's last-run file every 6 hours and fails when it is older
  than 1 hour.

## 5. Deploy from `main`, then check

- Services deploy from CI on push to `main`, or from the mini runner. Not
  from a laptop. [St] [Se] [B] (`auto-deploy.sh` on the mini)
- A deploy refuses a checkout that is behind `origin/main`. [B]
  (`check-deploy-source.sh`)
- Before a migration, take a D1 bookmark. [St]
- After the deploy, CI requests the health route and fails when `commit` is
  not the deployed commit, with the retry in [site.md](site.md) §12. [St]
  `tools/deploy-check.mjs` does this check, and `deploy-check.mjs stamp`
  writes the commit at build time. A factory run uses it to guard a medium
  merge, with automatic revert ([factory.md](factory.md) §9).
- An hourly scheduled check counts `deploy_stale` when `main` is ahead of the
  live commit for more than 45 minutes. [St]
- A deploy that fails counts `deploy_failed`. [St] [B] (no alert today)

## 6. Cost watch

- A daily job per app prints burn this month, the month's projection and
  the runway, and counts `cost_over` when the projection passes the app's
  monthly limit. [B] (`magalu-cost.sh`) [St] (`model_spend`)
- The limit is a value in the app's config, set in the same PR that adds the
  job. An unset limit counts `cost_check_skipped`. [St] (unset today)
- Sources: Cloudflare, model providers (Anthropic, OpenAI), hosting (Magalu),
  mail (Postmark), media (LiveKit). [St] (`ops-worker/costs.ts`) [B]
- Each provider console has its own budget alert as a second line. The
  runbook lists which consoles have one.
- The Apple and Google developer renewal dates are in the runbook. The cost
  job counts `renewal_due` 30 days before each.
- The job runs on mz-mini or in a Worker cron. Not on the laptop. [B] is the
  exception to fix.

## 7. Runbook

- `docs/OPERATIONS.md` has an `Alerts` table: failure kind, source, first
  read, next step. [St]
- Every failure kind has a section. The digest mail links the section, or
  states the next step itself. [St] (`ALERT_NEXT_STEP`)
- The runbook names who holds each credential the fix needs (a Keychain
  item, a console), never the value.
- A failure kind with no runbook section is a bug in the PR that added it.

## 8. DNS as a file

- `dns.md` in the infra or app repo: one table per zone, with name, type,
  value and what the record serves. [B]
- Records the app owns are set by an idempotent `ensure-*` script where
  Cloudflare holds the zone. [St] (`ensure-mail-routing.mjs`)
- A PR that changes a record changes `dns.md` in the same PR.

## 9. Checklist for a new app

- [ ] `docs/backups.md` with the inventory; a daily backup job; the backup
      bucket in another region or account; `manifest.json`.
- [ ] A restore test script; its first run recorded before launch.
- [ ] `/health` with the commit on every service; a row in the uptime list.
- [ ] Deploy from CI or the mini; the commit check after deploy; the hourly
      `deploy_stale` check.
- [ ] A cost job with a monthly limit; console budget alerts listed.
- [ ] `docs/OPERATIONS.md` with the `Alerts` table.
- [ ] `dns.md`.
- [ ] Every failure kind feeds the alert digest.
- [ ] A row in the target file for each rule the app does not follow yet.

## Decisions

Defaults chosen 2026-12-03. Each is reversible: change it with a PR here.

1. **One digest per app, not one mail per check.** Bipe's cost and uptime
   scripts mail on their own and repeat daily. Starlings' digest follows
   alerts.md. All checks feed it.
2. **Time Travel is not a backup.** It cannot survive an account loss, and
   most data is outside D1.
3. **Backups in another region or account.** Bipe's cross-region copy is the
   only one that survives a region loss.
4. **Quarterly restore test.** Bipe ran one restore test, once. A backup that
   was never restored is a guess.
5. **The uptime check runs on mz-mini.** It is always on and already runs
   Bipe's check. GitHub watches the mini, so the watcher has a watcher.
6. **5 minutes, two failures.** Bipe's numbers. A blip does not mail.
7. **45 minutes for `deploy_stale`.** Starlings' number. It covers a slow CI
   run.
8. **No deploys from a laptop.** A laptop deploy leaves no record and can
   ship code that is not on `main`.
