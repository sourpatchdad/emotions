# How the demo is published

For Nathan, and for any agent that looks after this. Darleny's guide is
[designing-with-claude.md](designing-with-claude.md).

```
 a branch from main                     main                        the installed app
 design/softer-cards  ── approved PR ──▶ stable  ── by hand, Nathan ──▶ TestFlight
        │  "Demo: on"                      │
        ▼                                  ▼
      "Demo" on GitHub: main + every experiment that is on, checked and built. Can only read.
        ▼
      "Publish the demo": main's own file. Makes it again, compares, publishes.
        ▼
      ghcr.io/sourpatchdad/emotions-web:demo
        ▼  the server asks every minute
      emotions-demo.sh: tries it beside the running one, swaps, checks, puts the old one back if it fails
        ▼
      https://feelings-demo.nbnstack.com
```

## Branches

| Branch | What it is | Who changes it |
| --- | --- | --- |
| `feature/`, `fix/`, `design/`, `docs/`, `chore/` | One experiment or change, from `main` | The person who made it, through Claude |
| `demo` | A record of what the demo shows: `main` and the experiments that are on | Only "Publish the demo" |
| `main` | What Nathan approved. Native builds come from here | Nathan, by merging a pull request |

A branch is on the demo when the newest `Demo:` line at the end of one of its own commit messages says `on`:

```
Put this on the demo

Demo: on
```

`npm run demo -- on` and `npm run demo -- off` write that commit. It changes no file.

**Why `demo` is made and not shared.** On a shared demo branch, experiments mix, one of them is hard to take out, and the
branch drifts from `main` until someone has to repair it. Here each experiment stays on its own branch, and
`scripts/demo/assemble.mjs` merges them again for every publish. So:

- One experiment goes off without the others. One goes into `main` without the others.
- `main` reaches the demo by itself after each merge. There is nothing to sync.
- An experiment that is in `main` leaves the list by itself.
- Every state the demo was ever in is a commit on `demo`, with each experiment and its version in the message.
- A commit someone puts on `demo` by hand is never shown. The content always comes from `main` and the branches.

Nothing is force-pushed. Never branch from `demo`, merge it or commit on it.

### When two things collide

| What happens | What the demo does |
| --- | --- |
| A new push fails a check | Nothing changes. The others can still publish, with the last version of this one that passed |
| Two experiments change the same lines | The new one is refused, and the message names the other branch and the files. A person decides which to show |
| `main` changed the same lines as an experiment | The experiment is left out and the rest goes on. Its next push says to merge `main` into it |
| Two people publish in the same minute | The first goes on. The second is built again on top of it |
| An older build finishes after a newer one | It is refused, on GitHub and again on the server |

## What an experiment may not change

`NEEDS_NATHAN` in `scripts/demo/assemble.mjs` lists what never reaches the demo from a branch: workflows, the server's
files, `scripts/`, packages, build and release settings, Claude's settings, and `src/storage`. A branch that changes one of
them gets a plain message, and goes through a pull request into `main` first. Storage is on the list because a change to
the database in a browser cannot be taken back by an older demo.

This is not a rule Claude is asked to follow. "Publish the demo" checks it with `main`'s copy of the file.

New words are allowed on the demo. An id the app does not know is shown by its name, and
`__tests__/savedForever.test.ts` protects the ids that shipped.

## Rights

- **"Demo"** runs a branch's code with a token that can only read this repository. There are no secrets to find.
- **"Publish the demo"** can write images and the `demo` branch. GitHub runs it from `main`, whatever a branch says. It never
  runs a branch's code. It takes finished pages from the build and puts them in an image made from `main`'s files.
- **The server** pulls. Nothing on GitHub can reach it, no port is opened, and no job runs there.
- **The container** has no rights, no disk, no Docker socket and no way out to the network.
- **Expo and Apple** are in none of this. No workflow or script here can start a build, and
  `__tests__/nativeBuilds.test.ts` fails if one is added.

**What is left.** GitHub lets anyone with write access give a workflow on their own branch more rights, so a contributor who
set out to could publish an image under the demo's name. It would run in that container, which holds nothing. Give write
access only to people you trust that far. Keep `main` protected, so a change to these files always waits for you.

## GitHub settings

One time, by Nathan. Both need [the GitHub CLI](https://cli.github.com) signed in as the owner.

**Nothing reaches `main` without Nathan.** In Git Bash:

```bash
gh api -X PUT repos/sourpatchdad/emotions/branches/main/protection --input - <<'JSON'
{
  "required_status_checks": { "strict": false, "contexts": ["ci", "browser", "container", "attribution", "branch-name"] },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "required_approving_review_count": 1,
    "require_code_owner_reviews": true,
    "dismiss_stale_reviews": true,
    "require_last_push_approval": true
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
```

`.github/CODEOWNERS` makes Nathan the reviewer of every file, and GitHub asks for the review when a pull request opens.
`enforce_admins` is off because GitHub does not let anyone approve their own pull request, and Nathan has to be able to
merge his.

**Workflows start with less.** Each workflow already asks for what it needs:

```bash
gh api -X PUT repos/sourpatchdad/emotions/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
```

No repository secret is needed.

**Darleny's Claude sessions.** For Claude to see for itself that the demo changed, add `feelings-demo.nbnstack.com` to her
environment: Claude Code on the web, the environment's settings, Network access, Limited, Allowed domains. It counts from
the next session. Without it Claude says "published" and never "live".

## Setting up the server

One time, by Nathan. Do it after the first "Publish the demo" run has passed, because the image has to exist. The demo that
runs now stays up until the new one has passed its checks.

1. **A token that can only read packages.** On GitHub: Settings, Developer settings, Personal access tokens, Tokens
   (classic). Tick `read:packages` and nothing else. The package registry does not take the newer kind. Write down when it
   expires.

2. **Copy two files** from this repository to the share:

   | From | To |
   | --- | --- |
   | `deploy/demo/emotions-demo.sh` | `/mnt/SourPatchNAS/scripts/emotions-demo.sh` |
   | `deploy/demo/docker-compose.yml` | `/mnt/SourPatchNAS/compose/emotions/docker-compose.yml` |

   Keep a copy of the compose file that is there now: `docker-compose.yml.before-demo`.

3. **Sign in and try it,** in a shell on the server:

   ```bash
   cd /mnt/SourPatchNAS
   sudo mkdir -p secrets/emotions-demo/docker
   sudo chmod 700 secrets/emotions-demo secrets/emotions-demo/docker
   sudo docker --config /mnt/SourPatchNAS/secrets/emotions-demo/docker login ghcr.io -u sourpatchdad
   sudo bash scripts/emotions-demo.sh
   sudo bash scripts/emotions-demo.sh status
   ```

   The login asks for the token and does not show it. The fourth line should end with `LIVE` and a build, and the last with
   "The site works."

4. **Every minute.** In TrueNAS: System, Advanced Settings, Cron Jobs, Add. Command
   `bash /mnt/SourPatchNAS/scripts/emotions-demo.sh`, user `root`, schedule `* * * * *`, both Hide boxes ticked.

The port, the reverse proxy and the address stay as they are, so check-ins in each browser stay too. They belong to the
address, not to the container.

To go back to how it was: turn the cron job off, put `docker-compose.yml.before-demo` back, and run
`sudo docker compose -f /mnt/SourPatchNAS/compose/emotions/docker-compose.yml up -d`.

**The server's copies are the ones that run.** A change in this repository does nothing there until Nathan copies it.

### Slack, if you want it

Make an incoming webhook for one channel in Slack, and put its address in
`/mnt/SourPatchNAS/secrets/emotions-demo/slack-webhook` as one line, `root` only (`chmod 600`). No file, no messages. It says
when the demo changed, at most once in fifteen minutes, and always when a version was refused or put back. A message has
who, the title of the commit and the build. GitHub tells you about pull requests by email, or through its own Slack app.

## Watching it

| To see | Look at |
| --- | --- |
| What is being tried, by whom, and what waits for the installed app | `npm run demo -- list` |
| What the demo serves right now | `curl https://feelings-demo.nbnstack.com/version.json` |
| What went into a build | `git fetch origin demo`, then `git log --first-parent origin/demo` |
| Why a push did not get there | The "Demo" run of that branch on GitHub |
| What the server did | `sudo bash /mnt/SourPatchNAS/scripts/emotions-demo.sh status`, or `/mnt/SourPatchNAS/logs/emotions-demo/deploy.log` |

The log holds builds, names and titles of commits. It never holds a check-in, because none reaches the server.

## Going back

**One experiment:** `npm run demo -- off design/softer-cards`. The others stay. Its work stays on its branch.

**One change inside an experiment:** `git revert` it on that branch and push.

**The whole demo, right now,** on the server:

```bash
sudo bash /mnt/SourPatchNAS/scripts/emotions-demo.sh rollback           # the one before
sudo bash /mnt/SourPatchNAS/scripts/emotions-demo.sh rollback abc1234   # any build that was published
```

It stays there, and new builds wait, until `resume`. That also gives a refused image another try.

A new image that does not work never gets this far. The script tries it beside the running one, on a port only the server
can reach: does it answer, is it the build it says, does the page open, is every script there. If it then fails in its
place, the one before comes back. A refused image is written down in `/mnt/SourPatchNAS/appdata/emotions-demo/refused` and
is not tried again.

## Into the app

1. `npm run demo -- list` shows what there is. Look at one: `git diff origin/main...origin/design/softer-cards`.
2. Open a pull request from that branch into `main`. All the checks run, the long browser tests too.
3. Merge it with a merge commit, so its author stays its author.

The other experiments are not in it, unless one was merged into this branch on purpose. The pull request's commits say so.
The demo then puts itself together again without the branch. The installed app does not change until Nathan makes a build
([ios-releases.md](ios-releases.md)).

## When something is wrong

| What you see | What to do |
| --- | --- |
| `NOT YET` from `npm run demo -- on` | The message says which files and which branch. Nothing was pushed |
| "Demo" failed | Read the job. Fix it on the branch and push again. The demo still shows what it did |
| "Publish the demo" says something else reached it first | Nothing. It started "Demo" again |
| Published, and the server does not take it | `status` on the server. On hold? `resume`. "could not be fetched"? The token expired, so sign in again (step 3) |
| `REFUSED` in the log | The reason is on the line. Push a fix, which is a new image. If the server was at fault, `resume` |
| `DOWN` in the log | Both images failed, so look at the server first: Docker, memory, port 8080. Then `rollback` with a build that worked |
| An experiment is `left out` | `main` changed the same lines. Merge `origin/main` into its branch, keep what both meant, push |
| The phone shows the old one | Tap "Demo", then Refresh. Pages are never cached and scripts have a new name each time, so nothing needs clearing |

## Checking the parts

```bash
npx jest demoAssemble demoHelper demoMark   # branches, conflicts, two at once, what is refused
bash deploy/demo/test.sh                    # the server's script on a pretend server. Needs Docker, takes a minute
node scripts/demo/build.mjs $(git rev-parse HEAD) && npx playwright test --grep @demo
```

`test.sh` breaks images on purpose, in a container of its own with its own registry. Never do that on the real demo.

`@demo` marks the browser tests that run before each publish. They cover the main tasks in half a minute. A pull request
into `main` runs all of them.
