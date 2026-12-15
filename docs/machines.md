# Factory machines

A factory machine runs `tools/factory-cron.mjs` on a timer and starts the
runs of [ops/schedule.json](../ops/schedule.json) that name it
([standards/factory.md](../standards/factory.md) §13, "Machines"). A run
with `host` starts only on that machine. A run without `host` starts on
the mini.

| Machine | Name (`FACTORY_HOST`) | Kind | Runs | Since |
| --- | --- | --- | --- | --- |
| Mac mini | hostname (none set) | macOS, always on | every run without `host` | 2026-12 |

`ops/schedule.json` is the source for which run starts where. This table
names the machines only.

The cmux VMs `cmux-envisioning` (2026-12-10) and `cmux-bipe` (2026-12-11)
ran `envisioning`, `envisioning:research-loop` and `bipe` until 2026-12-13.
mz dropped cmux premium that day, and every run is on the mini again. The
setup below stays for a Linux machine in the future.

## Which target can leave the mini

A target can run on a Linux machine when no step of its run needs macOS:
its local gate, its intake and its ship path. CI on the PR is the compile
gate for Apple code, so a Swift change alone does not keep a target on the
mini. These do:

- a ship path that runs on the mini (the Starlings land queue);
- a local gate that only the mini runs (`swift test`, `remote-build`);
- an intake that reads a Mac app (Apple Notes).

## Set up a cmux VM (retired 2026-12-13)

One machine per business: the credentials of one business never go on the
machine of another. Do the steps in this order.

1. **Claude login.** mz signs in once on the machine (`claude`, then the
   browser login). The claude.ai connectors come with the login: check
   `claude mcp list` for the target's intake and report connectors.
2. **GitHub token.** A fine-grained token of the business's GitHub org,
   366 days, for the target's repos only (the `factory-target` block).
   Repository permissions: Contents, Issues and Pull requests read and
   write; Workflows read and write; Actions, Commit statuses and Repository
   security advisories read-only. Name it `factory <machine>`. Copy it to
   the machine with `cmux vm push --secret <vm-id> <file> --mode 600`, run
   `gh auth login --with-token` and `gh auth setup-git`, then delete the
   file on both sides. The token never goes through chat or a log.
   GitHub gives fine-grained tokens no Checks permission, so `gh pr checks`
   fails on the machine; runs wait with `tools/pr-checks.mjs`, which reads
   what the token can read.
3. **Checkouts.** Clone into `~/work`. Link `~/Dev/<path>` to them so the
   paths of the target playbook work as on the mini. A private repo fetches
   with its read-only deploy key and pushes over HTTPS with the token:
   `git remote set-url --push origin https://github.com/<repo>.git`.
4. **Worktrees.** Make the playbook's worktrees with
   `git -C <checkout> worktree add --detach <path> origin/main`.
5. **Secrets.** Copy no `.env` that the gate does not need. Prefer a CI
   check (a preview build) to a local gate that needs production keys.
6. **Scheduler.** Clone `michellzappa/factory` to `~/Dev/factory`, install
   `cron` (`sudo apt-get install -y cron`), then run
   `FACTORY_HOST=<name> node tools/factory-cron.mjs --install`. The line
   sets `CMUX_CLAUDE_AUTH=own` and `CMUX_CODEX_AUTH=own`.
7. **Check.** `node tools/factory-cron.mjs --dry-run` on the machine prints
   the command of each run that names it. Then set `host` on the run in
   `ops/schedule.json`, update the target playbook, and add the machine
   here.
8. **No CI runner.** A runner on the machine runs the code of every PR
   next to the token and the Claude login ([gates](../standards/gates.md)
   §8). CI stays on GitHub's runners.
9. **Keep it on.** A paused VM runs nothing. Do not pause a factory
   machine.

## Token expiry

The retired cmux VM fine-grained tokens expire after about a year
(`cmux-envisioning` on 2027-12-12, `cmux-bipe` on 2027-12-11) unless revoked
earlier in the `envisioning` and `bipe-chat` org settings.
