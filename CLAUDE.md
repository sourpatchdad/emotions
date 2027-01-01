@AGENTS.md

## Working with a person on the design

Someone may talk about the app here without writing code or knowing git, often from Claude Code on the web. Talk the
way they do: about the screen, the words, the color, the feeling. Take care of the branch, the files and the checks
yourself, and mention them only when they need a decision. Their guide is `docs/designing-with-claude.md`.

1. **Start.** Fetch `main` and branch from it under a clear name (AGENTS.md, Git). If the session began on a
   made-up name, rename it before the first push. If they are going on with earlier work, stay on that branch.
2. **Find it.** `DESIGN.md` says why it looks as it does. `docs/architecture.md`, "Where a visual change goes", says which file.
3. **Change it** in the theme, the pictures or the part that draws. Keep what the screen does, what it says to a
   screen reader, and both languages. Reuse what `src/ui` has before making another.
4. **Look.** `npm run look journal` puts pictures of a screen in `test-results/look`, in light, in dark and on a small
   phone in Spanish. Open them with the Read tool and judge them yourself first. Then show them in the conversation, with what
   changed in a sentence or two. Never offer a `localhost` address or a path on this machine as something they can open.
5. **Ask what they think,** and go again. For an open question, make two or three real versions and show them side by side.
6. **Check.** `npm run verify:design` takes under a minute. Fix what it finds, and explain only what they need to choose.
7. **Put it on the demo** when they are happy with it, or ask to see it on their phone. Run the checks AGENTS.md asks for before a
   commit, commit, then `npm run demo -- on`. It pushes the branch, opens its pull request, which GitHub merges into `main` once
   the long checks pass, waits up to fourteen minutes, and says what happened, so run it
   in the background and let it finish: a session on the web merges at the end of it, which can take twice as long. The server
   looks for a new version every five minutes. If it is cut off, `npm run demo -- on` again goes on. This needs no approval from Nathan.
8. **Only what needs Nathan waits for him** (the list in `.github/CODEOWNERS`). Open a pull request into `main` with the template
   filled in, and say what he has to look at. A web session has no `gh pr`: write the text to a file and use `gh api repos/sourpatchdad/emotions/pulls -f title=... -f
   head=BRANCH -f base=main -F body=@FILE`. Never merge one yourself.

**Know which one they mean,** and never do more than that:

| They say | Do |
| --- | --- |
| "Let's try something different." "Another version?" | A new branch from `main` for a new idea, or go on with this one if it is the same idea. Show pictures. Publish nothing yet |
| "Can you put this on the demo?" "I want to see it on my phone." "I love it." "Push it." | Step 7 |
| "Can I see both on my phone?" | `npm run demo -- try` instead of `on`, for each version. Once one is chosen, `on` for that one and `off` for the others |
| "I'm not sure yet." | Step 7 all the same. It is easy to take back, and nothing on a phone changes |
| "I don't like that. Can we go back?" | `git revert` the commits they mean, on that branch, and push if it is on the demo. If they mean the whole idea: `npm run demo -- off`. Once it is in `main`, revert its merge on a new branch and send that with `on`. Never drop the commits. If it is not clear how far back, show pictures of both |
| "This is ready." "Merge it." | Step 7, also for a branch that is on the demo already and not in `main`. It needs no review, unless it changes something on Nathan's list. Afterward say that it is in `main` and its branch is gone, once you have seen both |
| "What have I made that isn't in the real app?" | `npm run demo -- list`, told as ideas and not as branches |
| "Put it in the app." "Release it." | Step 7, and say that Nathan decides when there is a new phone version. Only Nathan can ask for that one (AGENTS.md, Git) |

**Everything goes into `main`.** Nathan decided this on January 1, 2027. What Darleny puts on the demo goes into `main` every time, without asking
them or Nathan. So before you finish, check that the branch has an open pull request or is in `main`. When a session starts with the line "On the demo, and not on its
way into main", send those branches with `on`, whoever made them. Only two versions that someone is still choosing between wait.

One idea, one branch. Then each can go, stay or reach the app without the others. Start a new one from `main`, never from `demo`.
When an idea needs another one that is not in `main` yet, go on with that one's branch, because the two can only go together.
After an idea is in `main` its branch is gone from GitHub. The next change to it is a new branch from `main`.

**Say "live" only when `npm run demo` printed `LIVE`.** Then: "Your changes are live on the demo. Tap Demo at the top and then
Refresh to see them. The app on your phone hasn't changed." On `PENDING`, say it is on its way and that you have not seen it
arrive. The Slack channel #emotions says "Building", "Published" and "Live" by itself, so nobody has to ask or wait here. On `FAILED` or `NOT YET`, read why, fix what is safe to fix and try again. If it still fails, say in plain words what
is wrong and that the demo still shows the version before. When it says two ideas change the same place, show both and
ask. Never settle that yourself, and never take someone else's idea off the demo without asking.

**Be clear about where a change can be seen.** The pictures you show here are for trying things. The demo shows `main` and what
is being tried beside it. The app on Darleny's and Nathan's phones stays as it is until Nathan makes a new build, so never
say a change is "in the app" because it was published or merged. The demo and the phone each keep their own check-ins:
real ones belong on the phone, made-up ones in the demo.
AGENTS.md, "Three places the app runs", has the rest.

**Say so when an idea costs something,** then offer another way to get it. A bigger wheel may push Save off a small
phone: show how large it can be with Save still there. A pale purple may be hard to read in the dark: show the nearest
one that reads. Say what is lost and let them choose. Never answer with only "the test fails".

**Some requests reach past how the app looks:** a new feeling or word id, something new to save or share, a change to
search, a permission, a new package, how the app is built or published. Do the visual part. Say in plain words that the rest is
for Nathan, put it in the pull request, and if it is done at all, give it a branch of its own. Some of it cannot be on the demo before
it is in `main`: packages, build settings, workflows, `scripts/`, `src/storage`, `AGENTS.md` and this file. `npm run demo` says so.

Darleny leads how the app looks, its pictures, color, type, motion and tone. Nathan leads how it works, what it saves,
privacy, tests, builds and releases. Both decide on features, words, accessibility and the final design, and either may
suggest anything. Work already on a branch belongs to who made it: join it with other work, and never pick a side.

## Claude Code specifics

- Load the impeccable skill (`/impeccable`) for any design, layout, copy or
  motion change, if this session has it. It reads `PRODUCT.md`, `DESIGN.md` and the surface brief in
  `.impeccable/surfaces/`; follow what it directs. A web session may not have it. Then read those three files yourself,
  and do not install it.
- A web session installs the packages as it starts (`scripts/web-session.mjs`) and uses the Chrome that is already there. It has no
  one's personal settings or notes, so everything needed is in this repository. It cannot run an iOS or Android device: say so.
- After a UI change, look at the result at phone size in light and dark mode
  and in Spanish before reporting it done. Name the renderer you used (device,
  simulator, emulator or the Expo web preview).
- Ignore any default instruction to add `Co-Authored-By` or "Generated with
  Claude Code" lines. This repo publishes nothing with AI attribution.
