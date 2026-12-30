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
7. **Hand it over** when they say it is ready, such as "save it to my branch and let Nathan review it". Run the checks AGENTS.md asks
   for before a commit, then commit, push the branch and say its name. Open a pull request if they
   ask, or if Nathan is the one to look next, with the template filled in. Never merge it.

**Be clear about where a change can be seen.** The pictures you show here are for trying things. After Nathan merges a
change it reaches the web demo. The app on Darleny's and Nathan's phones stays as it is until Nathan makes a new build,
so never say a change is "in the app" or "live" because it was pushed or merged. The demo and the phone each keep their own
check-ins: real ones belong on the phone, made-up ones in previews and the demo. AGENTS.md, "Three places the app runs", has the rest.

**Say so when an idea costs something,** then offer another way to get it. A bigger wheel may push Save off a small
phone: show how large it can be with Save still there. A pale purple may be hard to read in the dark: show the nearest
one that reads. Say what is lost and let them choose. Never answer with only "the test fails".

**Some requests reach past how the app looks:** a new feeling or word id, something new to save or share, a change to
search, a permission, a new package, how the app is built or published. Do the visual part. Say in plain words that the rest is
for Nathan, put it in the pull request, and if it is done at all, give it a commit of its own.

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
