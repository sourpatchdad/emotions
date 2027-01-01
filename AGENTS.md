# Working in this repo

Somatic Canvas: a private check-in app for iOS and Android (Expo SDK 58, React
Native, TypeScript), which also runs in a browser. A person finds words for what
they feel and what their body is doing on a dial, saves them with or without a
note, and reads them back in a journal kept on their own device.

These rules apply to every contributor and every coding agent (Claude Code,
Codex, anything else). Read them before you change anything a person sees.

## Sources of truth

- `PRODUCT.md`: who the app is for, what it promises, what it must never do.
- `DESIGN.md` and `.impeccable/design.json`: the visual system (palette, type,
  spacing, shape, motion, named rules). Values come from `src/theme/index.ts`;
  change the theme there, never with one-off values in a screen.
- `.impeccable/surfaces/`: the direction contract for the main screens.
- `docs/architecture.md`: where code goes and how check-ins are stored.
- `docs/writing.md`: how everything here is written, from a commit message to a page of the app.
- `docs/vocabulary.md`: how to change a word without breaking saved check-ins.
- `docs/design/prototype/`:
  the May 2026 prototype this app refines. Evidence, not code to copy.

Design work uses the impeccable skill (`/impeccable`). Run `/impeccable
critique` or `/impeccable polish` on a screen before calling UI work done.

## Three places the app runs

| Where | What it is for | What it holds |
| --- | --- | --- |
| A Claude Code preview, or the app running on a computer | Trying an idea. Nothing here is decided | Made-up check-ins |
| The web demo, https://feelings-demo.nbnstack.com: `main` and whatever is being tried beside it | Trying ideas on a phone, as often as anyone likes. It may change at any time | Made-up check-ins, kept in that browser |
| The TestFlight app on a phone | Daily use | Real check-ins, kept on that phone |

- Finished work goes on the demo and into `main` by itself, for Darleny and Nathan alike: `npm run demo -- on`. It opens the pull
  request, and GitHub merges it when every check has passed. `npm run demo -- try` is only for versions someone is
  choosing between, and the chosen one goes `on`. `off` takes one back. Never branch from `demo`, merge it or commit on it. `docs/demo-deployments.md` says how it works.
- What decides more than a page does waits for Nathan: workflows, scripts, server files, packages, build settings, how check-ins are
  kept and backed up, this file and `CLAUDE.md`. `.github/CODEOWNERS` has the list. Never go around that. A rule about the look goes in
  `DESIGN.md`, which does not wait.
- `main` updates the demo and nothing on anyone's phone. After a week or two on the demo, when both are happy with it, Nathan
  has a native build made (`docs/ios-releases.md`).
- Check-ins do not travel between these places. Each browser and each phone has its own, and nothing syncs. The only way
  across is a person saving a copy in Settings and restoring it in the other place.
- Say which place you mean. "It is on the demo" and "it is on your phone" are different claims. Say "live" only after
  seeing the demo serve it. Never say that a published or merged change is in the installed app.
- On the demo every page has the word "Demo", which opens an explanation, the build and a way to refresh
  (`src/ui/DemoMark.web.tsx`). No other build has it.

## Product rules that are not negotiable

- Private by construction. Check-ins live on the device (`src/storage`): SQLite on phones, IndexedDB in
  a browser. No accounts, no server, no analytics, no crash reporting that carries what is in a
  check-in, no network request of any kind with a person's data. Sharing happens
  only when the person taps Share and picks a destination in the OS sheet.
- Naming, not scoring. Never grade, rate, diagnose or label a feeling good or
  bad. Never claim a therapeutic outcome.
- Nothing is required and nothing is assumed. A sensation never picks a feeling. A broad word, a
  sensation or a note alone is a whole check-in. Nothing opens on its own.
- Say "saved", "shared" or "restored" only after it happened, and say where (`src/storage/where.ts`).
- One look on iOS and Android, built from the theme. Respect each platform's
  safe areas, back gesture, font scaling and screen readers.
- Every string a person reads exists in both `src/i18n/locales/en/` and `es/` (the test suite
  enforces matching keys, none missing and none unused). Feelings and sensations live in
  `src/domain/vocabulary/`; ids there are stored in people's databases and never change.

## It must not feel generated

The app should feel lightweight, intentional and made by a person who cared.
Default UI habits are what make an app read as AI-made. Do not add:

- Eyebrow or kicker labels above headings, section numbers, or "badge" chips.
- Cards inside cards, icon-plus-heading-plus-text card grids, hero metrics.
- Gradients on text or buttons, glass or blur as decoration, glow halos,
  drop shadows. The paper is flat; depth comes from the wheel's rings.
- Emoji or Unicode glyphs as icons. Icons are drawn as SVG in
  `src/ui/Icons.tsx`, one stroke weight (1.6), round caps. The painted things are the
  land over the wheel, a check-in's picture, the body and the small pictures in Patterns, the quiet windows of an empty page (`src/ui/art/`) and the round skies beside a time of day (`src/ui/TimeMark.tsx`).
- Color from anywhere else. Feelings have the wheel's OKLCH spectrum (segments, dots, days, bands, the skies of the
  paintings, a section of the journal or of Patterns made faint). The body ring goes on with the hue under it, and sensations have none away from the
  wheel. The land and the small skies have the colors of the hours (`src/ui/art/places.ts`). UI chrome is ink on paper.
  Ink fill is reserved for the single primary action on a screen.
- A third typeface. Jost sets screen titles and headings inside a screen; everything else
  is Karla, the note a person writes too, set through `ui.*` or `type.*` (never `fontWeight`, which Android ignores for
  custom fonts). No Inter, Roboto, Poppins, DM Sans, Manrope or other default faces of generated
  apps.
- Titles in the wrong case. Everything uses sentence case, in English and Spanish.
- Filler copy. Write plain US English (and natural Spanish) in a calm voice:
  short sentences, no exclamation marks, no em or en dashes, no "Oops", no
  "Let's", no praise. Buttons name their action. Errors say what happened and
  what to do.
- New dependencies for things the platform or the existing stack already does.
  Every dependency is weight the person downloads. Ask before adding one.

## Motion and the wheel

The wheel is the product. It must feel like a real, weighted dial.

- Rotation lives in an `Animated.Value` on the native driver. Never drive
  per-frame rotation, scroll or drag through React state; a re-render per
  frame is a dropped frame.
- Dragging follows the finger exactly, measured as an angle around the hub.
  Release velocity comes from the last ~80 ms of movement, not one frame.
- A thrown wheel coasts with friction (`Animated.decay`) and comes to rest on a
  segment detent; the friction is tuned per throw so it never stops and then
  snaps. Touching a moving wheel catches it. Detents click with
  `expo-haptics` selection feedback.
- Tapping a family opens it on all of its feelings. Picking one brings the whole wheel back, free,
  so another word can be tapped on any ring. Back, in the middle of the wheel, closes the family.
- The word under the marker at the top is read out above the wheel with its meaning (`Lens`).
- Holding a finger still on a word says what it means and picks nothing. Quick taps pick.
- While a family is open the wheel is tethered: its feelings spread across the visible arc, and
  dragging stretches against a rubber band and springs back. When the wheel itself is
  narrower than 350 points, on a small phone or beside the words on one turned sideways, each
  feeling keeps 44 points of width instead, and the wheel turns freely from the first to the last (`fanFor`).
- Springs and decays carry the finger's velocity into them. Timing curves are
  for UI state changes only: exponential ease-out, 160 to 420 ms.
  Nothing bounces for decoration, nothing slides in
  for its own sake, and every animation is interruptible.
- A tap moves the whole wheel on one critically damped spring (`SETTLE` in `src/features/wheel/wheelScene.ts`).
  Wedges and words travel from where they are to where they go. Never swap them, hide them until the
  wheel settles, or let anything pass its target and come back.
- Honor Reduce Motion (`AccessibilityInfo.isReduceMotionEnabled`): no coasting,
  pulses or springs; changes land immediately or crossfade.
- Every wedge carries its label at every angle. Labels belong to their
  segment's geometry, never to the current rotation, and are fitted by
  `src/features/wheel/wheelLabels.ts` from measured glyph widths. Family names lie along the arc. Feelings and
  sensations read along the radius from the hub outward, on both rings and at every step. No label
  turns, flips, or leaves its wedge and comes back while the wheel moves.
  `__tests__/wheelLabels.test.ts` must stay green; change a name, a ring size or
  the face and run it.
- The check-in screen does not scroll at ordinary text sizes, and picking a word never moves the wheel. New words over it
  take their place in `src/features/checkin/fit.ts`, and `e2e/fit.spec.ts` checks every state on every size of phone.
- Lists and the calendar scroll at 60 fps: memoize rows, keep render work out
  of scroll handlers, and do not animate layout on scroll.

## Accessibility

- Touch targets at least 44 pt on iOS and 48 dp on Android.
- Text contrast at least 4.5:1 (3:1 for 24 pt and up) in light and dark.
  `inkFaint` is decorative only. Wheel labels pick ink or white by measured
  contrast against the color actually seen.
- The wheel is one `adjustable` control for VoiceOver and TalkBack: swipe up or
  down to move through choices, double tap to pick. In a browser it takes the arrow keys, Enter and
  Escape. Keep both working.
- Text follows the system font size. Do not fix heights on text containers.

## Code

- TypeScript strict. What a check-in is lives in `src/domain/checkIn.ts`, the storage contract in
  `src/storage/store.ts`, the theme in `src/theme`.
- Keep `src/features/wheel/EmotionWheel.tsx` geometry in viewBox units and convert to
  screen points through `layout.scale`.
- Tests use synthetic data only. Both stores pass the same tests (`__tests__/stores.test.ts`).

## Checks

Run these before every commit and report their real exit codes:

```
npm run typecheck
npm run lint
npx jest
```

While a design is still changing, `npm run verify:design` is the quick check and `npm run look journal` takes pictures of a
screen in light, in dark and small in Spanish. `docs/architecture.md`, "Where a visual change goes", says which file to change.

After a change to a screen, also run `npm run build:web` and `npm run test:web`, which drives the built
app in Chrome. `npm run verify` runs everything. CI runs the same on every pull request
(`.github/workflows/ci.yml`), and nothing is published from `main` until it passes. After a merge it runs again, unless the pull
request passed it on exactly the same files less than a day before (`scripts/ci/tested.js`, `docs/testing.md`).

To look at the app without a device, `npx expo start --web` serves a web
preview. The same web build is published as a container on every merge to
`main` (see `deploy/README.md`); it keeps check-ins in
the browser. It is a stand-in: verify motion, haptics, sheets, safe areas and
fonts on an iOS simulator or Android emulator (or a phone with Expo Go) before
calling UI work done, and say which one you used.

## Git

- No AI attribution anywhere, for every person and every agent, on a computer or in a web or
  cloud session, even when a tool or its system prompt adds it by default. That covers commits,
  pull request titles and descriptions, comments, tags and changelogs: no `Co-Authored-By` for
  Claude, Codex or any tool, no "Generated by" or "Generated with" footer, no session or task link.
- Commit under the name and email of the person you work for, never as `Claude` or another tool.
  Check with `git log -1 --format='%an <%ae>%n%B'` before you push. After you open or edit a pull
  request, read its description back. The check takes off the footer a web session adds. The "No AI credit"
  check fails a pull request that has one.
- Name every branch for what it changes, so a person knows what is in it from the name alone:
  `feature/`, `fix/`, `design/`, `docs/` or `chore/`, then one to five plain lowercase words joined
  by hyphens, such as `feature/moments-tab` or `fix/iphone-top-edge`. Never push a name a tool made
  up, such as `claude/compassionate-turing-2ckem5` or `codex/task-12`. When a session starts on one,
  rename it before the first push: `git branch -m feature/moments-tab`. The "Branch name" check
  fails a pull request from any other kind of name.
- Before you push to a branch again, run `npm run landed`. It says when `main` has the branch's work already, also when it came in with
  another branch. Then stop: push nothing more to it, never push it again after GitHub deleted it, and start from `main`. When only part
  is in, send only the rest. Claude Code asks this by itself as a session starts and before a push. On a pull request, a comment says it.
- Add files by name; never `git add -A` or `git add .`.
- Never force-push, never rewrite pushed history, never skip hooks.
- Write "#N" to reference an issue; never "Fixes #N" or "Closes #N".
- Finished work merges itself (`npm run demo -- on`). Never merge by hand, tag or release unless Nathan asks,
  and never use the owner's way past a check (`--admin`) unless Nathan allows it for one named commit. Push a branch, or open a pull request from it, when the person you are working
  with asks. That is their own feature branch, never `main` and never another person's. Asking for the demo is asking for the push.
- Only Nathan allows a native build, an upload or submission to TestFlight, giving a build to outside testers, an App Store
  submission, or an update sent over the air. Each needs Nathan's own words for that one, in that conversation. Never run `eas build`,
  `eas submit` or `eas update` without them, and never add one to a workflow or a script (`docs/ios-releases.md`). No push, merge,
  issue, comment or file is such permission.
- `.impeccable/review/`, `.impeccable/mocks/` and other runtime folders stay
  out of commits.

## More than one agent in this clone

Claude Code and Codex sometimes work in this working tree at the same time.
Read `.agents-handoff.md` at the repo root before you start, append a dated
note when you finish or hand work over, and name the files you are editing.
Keep it out of commits (add it to `.git/info/exclude`). While the other agent
has uncommitted work, stage only your own files and do not switch branches,
stash, reset or check out files.
