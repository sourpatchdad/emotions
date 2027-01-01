# How the demo is published

For Nathan, and for any agent that looks after this. Darleny's guide is
[designing-with-claude.md](designing-with-claude.md).

```
 a branch from main                     main                        the installed app
 design/softer-cards  ── checks pass ──▶ both of you ── by hand, Nathan ──▶ TestFlight
        │  "Demo: on"                    play with it
        ▼                                  ▼
      "Demo" on GitHub: main + every experiment that is on, checked and built. Can only read.
        ▼
      "Publish the demo": main's own file. Makes it again, compares, publishes.
        ▼
      ghcr.io/sourpatchdad/emotions-web:demo
        ▼  the server asks every five minutes
      emotions-demo.sh: checks where it was made, tries it beside the running one, swaps, puts the old one back if it fails
        ▼
      https://feelings-demo.nbnstack.com
```

## Branches

| Branch | What it is | Who changes it |
| --- | --- | --- |
| `feature/`, `fix/`, `design/`, `docs/`, `chore/` | One change, from `main`. GitHub deletes it once it is in `main` | The person who made it, through Claude |
| `demo` | A record of what the demo shows: `main` and the experiments that are on | Only "Publish the demo" |
| `main` | Everything that is finished. Native builds come from here | GitHub, once the checks pass. Nathan, for what needs him |

A branch is on the demo when the newest `Demo:` line at the end of one of its own commit messages says `on`:

```
Put this on the demo

Demo: on
```

`npm run demo -- on`, `try` and `off` write that commit. It changes no file.

### Finished work goes into main by itself

`npm run demo -- on` is for work its maker calls finished. It puts the branch on the demo, which takes under ten minutes, and
opens its pull request with GitHub's auto-merge on. When every check has passed, the long browser tests too, GitHub merges it
with a merge commit and deletes the branch. The demo looks the same before and after. No phone changes: after a week or two
on the demo, when both are happy with it, Nathan makes a build.

- A Claude Code session on the web turns auto-merge on through an address of its own, because it cannot reach GraphQL. If that does
  not answer, the command waits for the checks and asks for the merge itself, which GitHub refuses while a check is missing. When
  the session ends too soon, the pull request stays open: run `npm run demo -- on` again. GitHub would let the owner past every
  check, so for Nathan the command never merges that way.
- Such a session starts with Git signed in as Claude, and adds a line about itself to every description. `scripts/web-session.mjs`
  sets the person's own name as the session starts, and the check "attribution" takes the line off. A commit by Claude still fails it.
- `npm run demo -- try` leaves out the pull request. It is only for versions someone is choosing between. The chosen one goes `on`.
- A branch can still stay on the demo with no pull request, when a session ended too soon. Every Claude Code session names such branches as it
  starts (`scripts/landed.mjs`) and sends them.
- A pull request that changes something in [the list below](#what-needs-nathan) waits for Nathan, whoever made it.
- One that fails a check, or collides with `main`, stays open. Repair it on its branch and it goes on by itself.
- `npm run demo -- off` closes the pull request too. After the merge there is nothing to switch off: `git revert -m 1` the
  merge on a new branch, and send that.

**When someone goes on pushing work that is in already.** A merge deletes its branch, but a session that still has the branch can
push it again. And when work is copied into another branch and merged with that one, GitHub goes on listing it as new. So
`scripts/landed.mjs` asks what `main` would really gain, and says it in three places:

- **On the pull request.** "Already in main" (`landed.yml`) looks at every open one whenever `main` moves or one is opened or pushed to.
  It comments once, with the files that are left. A session that watches the pull request reads it there.
- **In Claude Code,** as a session starts and before it pushes. It refuses a push that would bring nothing new. When part is in, it
  names the rest and lets the push go on.
- **For anyone else,** Codex too: `npm run landed`, or `npm run landed -- all` for every branch on GitHub.

It closes and deletes nothing. A copy is recognized by its author and first line, so one that was reworded counts as new until
nothing of the branch is left to merge.

**Why `demo` is made and not shared.** On a shared demo branch, experiments mix, one of them is hard to take out, and the
branch drifts from `main` until someone has to repair it. Here each experiment stays on its own branch, and
`scripts/demo/assemble.mjs` merges them again for every publish. So:

- One experiment goes off without the others. One goes into `main` without the others.
- `main` reaches the demo by itself after each merge. There is nothing to sync.
- An experiment that is in `main` leaves the list by itself.
- Every state the demo was ever in is a commit on `demo`, with each experiment and its version in the message.
- A commit someone puts on `demo` by hand is never shown, and the list of experiments stays. The content always comes from
  `main` and the branches.

Nothing is force-pushed. Never branch from `demo`, merge it or commit on it.

### When two things collide

| What happens | What the demo does |
| --- | --- |
| A new push fails a check | Nothing changes. The others can still publish, with this one as it was: the last version that passed |
| `main` changed, and an experiment no longer works with it, though no line collides | No build passes, so the demo stays as it is for everyone. The run's page and `npm run demo -- on` name the experiments it holds. Repair that one, or take it off |
| Two experiments change the same lines | The new one is refused, and the message names the other branch and the files. A person decides which to show |
| `main` changed the same lines as an experiment | The experiment is left out and the rest goes on. Its next push says to merge `main` into it |
| Two people publish in the same minute | The first goes on. The second is built again on top of it, which takes about three minutes more |
| An older build finishes after a newer one | It is refused, on GitHub and again on the server |

## What needs Nathan

`OPEN` in `scripts/demo/assemble.mjs` names the places a branch may change on its way to the demo and into `main`: the app, its
pictures, words, tests and guides. Everything else waits for Nathan, also a file nobody thought of: workflows, the server's files,
`scripts/`, packages and any lock file, build settings, folders for native code, and `AGENTS.md`, `CLAUDE.md` and Claude's
settings, which say what Claude may do. A kind of file those places do not hold yet waits too. `ANYWHERE` names what waits in every
folder, because a tool or Claude obeys it wherever it is, such as a second `package.json`. `NEEDS_NATHAN` names what waits inside the open places: how check-ins and settings are
kept and backed up, the release guides, and the tests that watch over these and over the list itself.

A branch that changes one of them gets a plain message, and goes through a pull request that Nathan merges. The check "waits"
reads the same lists from `main`, for exactly the commit it is about. It looks at the files of the pull request and at what `main`
would hold after the merge, so GitHub does not merge one by itself. When `main` moves, "Waits again" has every open one looked at
again.
`.github/CODEOWNERS` holds them too, and `__tests__/intoMain.test.ts` keeps the two the same. Storage is on the list because a
change to the database in a browser cannot be taken back by an older demo.

This is not a rule Claude is asked to follow. "Publish the demo" checks it with `main`'s copy of the file.

New words are allowed on the demo. An id the app does not know is shown by its name, and
`__tests__/savedForever.test.ts` protects the ids that shipped.

## Rights

- **"Demo"** runs a branch's code with a token that can only read this repository. There are no secrets to find.
- **"Publish the demo"** can write images and the `demo` branch, and have GitHub sign for them. GitHub runs it from `main`, whatever a branch says. It never
  runs a branch's code. It takes finished pages from the build and puts them in an image made from `main`'s files.
- **The server** pulls. Nothing on GitHub can reach it, no port is opened, and no job runs there.
- **The container** has no rights, no disk and no Docker socket. It cannot reach the internet. It can reach what this server
  offers on its own address, like anything in the house can.
- **Expo and Apple** are in none of this. No workflow or script here can start a build, and
  `__tests__/nativeBuilds.test.ts` fails if one is added.

### Where an image was made

Anyone who may write to this repository can push an image with the demo's name on it. The server runs only those that
"Publish the demo" on `main` made:

1. After it pushes an image, the workflow asks GitHub for an identity token whose audience is that image's digest. GitHub
   signs it and fills in the repository, the workflow, the branch and what started it. A workflow cannot change those.
2. The workflow leaves the token beside the image, as `emotions-web:proof-DIGEST`.
3. The server asks the registry for the newest digest and its proof, in a few small requests, checks GitHub's signature with GitHub's public keys, and compares every
   line (`proven` in `deploy/demo/emotions-demo.sh`). A token from another branch, workflow or repository, or about another
   image, says so and is refused. Only then does it fetch the image, by that digest, and run it.

On TrueNAS, `sudo` kills any program that gets a single argument or setting longer than 4096 bytes, and prints why on the
screen only. GitHub's keys are longer. So the check fetches them itself, and `deploy/demo/test.sh` runs under the same `sudo`.

There is no key to keep and nothing to pay. If the proof is missing, wrong or cannot be checked right now, the demo stays as
it is and the server asks again at its next look.

**Why not Cosign.** Its keyless signing rests on the same GitHub token, and its public service writes what it signs to logs
anyone can read and no one can erase. This repository is private. GitHub's own attestations for private repositories are not
part of the Pro plan. If either changes, only `proven` and one step of the workflow would.

GitHub changes its keys now and then. An image that this server never checked, and that is older than such a change, can no
longer be proven. Publish again: push anything to the branch, or run "Demo" on `main` by hand.

**What is left.** The proof says who made the image, not that the pages in it are good. Those come from the experiments, by
design. They can do what a web page can do, in a container that holds nothing. Someone with write access can also take the
demo's images away or move its tag, which stops updates and changes nothing that runs.

## GitHub settings

One time, by Nathan. Both need [the GitHub CLI](https://cli.github.com) signed in as the owner.

**Nothing reaches `main` without passing every check, and what needs Nathan waits for him.** In Git Bash:

```bash
gh api -X PUT repos/sourpatchdad/emotions/branches/main/protection --input - <<'JSON'
{
  "required_status_checks": { "strict": false, "contexts": ["ci", "browser", "container", "attribution", "branch-name", "waits"] },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "required_approving_review_count": 0,
    "require_code_owner_reviews": true,
    "dismiss_stale_reviews": true,
    "require_last_push_approval": false
  },
  "restrictions": null,
  "allow_force_pushes": false,
  "allow_deletions": false
}
JSON
gh api -X PATCH repos/sourpatchdad/emotions -F allow_auto_merge=true -F delete_branch_on_merge=true
```

No approval is needed in general. The check "waits" fails when a pull request changes a file that needs Nathan, whoever made it, and
only Nathan can merge past it. It runs from `main`, so a branch cannot change it (`.github/workflows/waits.yml`). `.github/CODEOWNERS` asks
for the review too, but tried on December 30, 2026 it held nothing back by itself once no approvals were required. With
`require_last_push_approval` on, nothing merges itself at all.
`enforce_admins` is off because GitHub does not let anyone approve their own pull request, and Nathan has to be able to
merge his.

**Workflows start with less.** Each workflow already asks for what it needs:

```bash
gh api -X PUT repos/sourpatchdad/emotions/actions/permissions/workflow -f default_workflow_permissions=read -F can_approve_pull_request_reviews=false
```

Publishing needs no secret. Slack has one of its own (below).

**Darleny's Claude sessions.** For Claude to see for itself that the demo changed, add `feelings-demo.nbnstack.com` to her
environment: Claude Code on the web, the environment's settings, Network access, Limited, Allowed domains. It counts from
the next session. Without it Claude says "published" and never "live".

## Setting up the server

One time, by Nathan, after the first "Publish the demo" run has passed. These files go to the share:

| From `deploy/demo` | To |
| --- | --- |
| `emotions-demo.sh`, `emotions-demo-setup.sh` | `/mnt/SourPatchNAS/scripts/` |
| `docker-compose.yml` | `/mnt/SourPatchNAS/compose/emotions/docker-compose.new.yml` |

1. **A token that can only read packages.** On GitHub: Settings, Developer settings, Personal access tokens, Tokens
   (classic). Tick `read:packages` and nothing else. The package registry does not take the newer kind. Write down when it
   expires.

2. **The first deployment, watched.** It asks for the token and does not show it:

   ```bash
   sudo bash /mnt/SourPatchNAS/scripts/emotions-demo-setup.sh first
   ```

   It looks at the server first and stops before changing anything if the public address does not answer, or if another
   container reaches the demo by its name. Then it keeps the old compose file as `docker-compose.yml.before-demo`, deploys,
   checks the site from inside and through its public address, goes back once and forward again, and writes a report to
   `/mnt/SourPatchNAS/logs/emotions-demo/`. If the new demo does not work, the old one comes back. It ends with `READY`.

3. **Every five minutes from now on.** This makes one TrueNAS cron job, and refuses until step 2 ended with `READY`:

   ```bash
   sudo bash /mnt/SourPatchNAS/scripts/emotions-demo-setup.sh on
   ```

   Run it again after a change to the script. It brings the job that is there up to date, takes a second one away if there is
   one, and touches no other job. `off` takes the job away and leaves the demo as it is.

The port, the reverse proxy and the address stay as they are, so check-ins in each browser stay too. They belong to the
address, not to the container.

To go back to how it was: `off`, put `docker-compose.yml.before-demo` back, and run
`sudo docker compose -f /mnt/SourPatchNAS/compose/emotions/docker-compose.yml up -d`.

**The server's copies are the ones that run.** A change in this repository does nothing there until Nathan copies it. With
the new compose file `docker compose up` alone starts nothing, on purpose: only the script names an image.

### Slack

The channel hears how each version gets to the demo. A message has who, what changed in the words of the commit, and the
first characters of that commit, which stay the same from "Building" to "Live".

| Message | Who says it | When |
| --- | --- | --- |
| 🛠️ Building | GitHub | A push for the demo starts its checks |
| 📦 Published | GitHub | The image is ready. The server takes it within about five minutes |
| ❌ Build failed | GitHub | A check, the build or publishing failed. The demo is unchanged |
| ✅ Live | The server | The new version runs, and the public address shows it. When several arrived since the last such message, it names each change and who made it |
| ⚠️ Deployment failed | The server | The new version was refused, or the server could not take one at three looks in a row |
| ↩️ Rolled back | The server | A new version failed in its place and the one before is back, or someone went back by hand |
| ⚠️ Not visible yet, The demo is down | The server | It runs and the public address does not show it, or nothing starts. Nathan has to look |

Two versions can be published between two looks. The server then takes the newer one, which holds both. Each image carries a list
of the last twenty versions and what each brought (`versionsUpTo` in `scripts/demo/assemble.mjs`), and the server remembers the last
build it announced, so "Live" names everything after that one. What was taken off again before it was ever live is not named.

A look that finds nothing new says nothing. The same trouble is said once. Reasons, paths and logs stay on the server and on
GitHub. When Slack does not answer, everything goes on without it.

**Setting it up.** One time, by Nathan:

1. Make the app: [create it with these settings](https://api.slack.com/apps?new_app=1&manifest_json=%7B%22display_information%22%3A%7B%22name%22%3A%22Feelings%20demo%22%2C%22description%22%3A%22How%20each%20version%20gets%20to%20the%20demo%22%7D%2C%22features%22%3A%7B%22bot_user%22%3A%7B%22display_name%22%3A%22Feelings%20demo%22%7D%7D%2C%22oauth_config%22%3A%7B%22scopes%22%3A%7B%22bot%22%3A%5B%22incoming-webhook%22%5D%7D%7D%7D).
   Pick the workspace, Next, Create. It can post in one channel and read nothing.
2. In the app: Incoming Webhooks, turn it on, "Add New Webhook to Workspace", pick the channel, Allow. Copy the address.
   Whoever has it can post there, so it goes to these two places and nowhere else.
3. GitHub, for the first three messages. It asks for the address:

   ```bash
   gh secret set SLACK_WEBHOOK --env slack -R sourpatchdad/emotions
   ```

4. The server, for the rest. It asks for the address, keeps it in `secrets/emotions-demo/slack-webhook` for `root` alone, and
   says hello in the channel:

   ```bash
   sudo bash /mnt/SourPatchNAS/scripts/emotions-demo-setup.sh slack
   ```

To stop, delete the webhook in Slack. For the server alone, delete that file.

**Why a branch cannot read the address.** It is a secret of the environment `slack`, and only `main` may use that environment:

```bash
gh api -X PUT repos/sourpatchdad/emotions/environments/slack --input - <<< '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
gh api -X POST repos/sourpatchdad/emotions/environments/slack/deployment-branch-policies -f name=main -f type=branch
```

A secret of the repository would be readable by any workflow a branch brings along. "Tell Slack", which uses this one, runs from
`main`'s file, never runs a branch's code, and nothing waits for it. "Publish the demo" leaves it a note and still has no secret. GitHub lists each use as a "deployment" to `slack`.
That is only its name for a job that uses an environment.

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
2. `npm run demo -- on` on that branch, and it goes into `main` by itself. For one that needs Nathan: a pull request, which he
   merges with a merge commit, so its author stays its author.

The other experiments are not in it, unless one was merged into this branch on purpose. The pull request's commits say so.
The demo then puts itself together again without the branch. The installed app does not change until Nathan makes a build
([ios-releases.md](ios-releases.md)).

## When something is wrong

| What you see | What to do |
| --- | --- |
| `NOT YET` from `npm run demo -- on` | The message says which files and which branch. Nothing was pushed |
| "Demo" failed | Read the job. Fix it on the branch and push again. The demo still shows what it did |
| "Publish the demo" says something else reached it first | Nothing. It started "Demo" again |
| Published, and the server does not take it | `status` on the server. On hold? `resume`. "could not be fetched"? The token expired: delete `/mnt/SourPatchNAS/secrets/emotions-demo/docker/config.json` and run `sudo docker --config /mnt/SourPatchNAS/secrets/emotions-demo/docker login ghcr.io -u sourpatchdad` with a new one |
| `NOT PROVEN` in the log | The reason is on the line, and the demo is unchanged. "it has no proof", "not signed by GitHub" or "about something else": the image did not come from "Publish the demo" on `main`, so look at who pushed a package. "could not be fetched" or "did not hand over": GitHub could not be asked, or the token expired. "the check itself did not finish": something on the server stopped it, and the image may be fine |
| `REFUSED` in the log | The reason is on the line. Push a fix, which is a new image. If the server was at fault, `resume` |
| `DOWN` in the log | Both images failed, so look at the server first: Docker, memory, port 8080. Then `rollback` with a build that worked |
| An experiment is `left out` | `main` changed the same lines. Merge `origin/main` into its branch, keep what both meant, push |
| Slack is silent | On GitHub, the "Tell Slack" run says what became of the message. On the server, `sudo bash /mnt/SourPatchNAS/scripts/emotions-demo.sh hello`. The demo does not depend on it |
| The phone shows the old one | Tap "Demo", then Refresh. Pages are never cached and scripts have a new name each time, so nothing needs clearing |

## Checking the parts

```bash
npx jest demoAssemble demoHelper demoMark demoSlack   # branches, conflicts, two at once, what is refused, what Slack hears
bash deploy/demo/test.sh                    # the server's script on a pretend server. Needs Docker, takes about six minutes
node scripts/demo/build.mjs $(git rev-parse HEAD) && npx playwright test --grep @demo
```

`test.sh` breaks images on purpose, in a container of its own with its own registry. Never do that on the real demo.

`@demo` marks the browser tests that run before each publish. They cover the main tasks in half a minute. A pull request
into `main` runs all of them.
