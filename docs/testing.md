# Testing

`npm run verify` runs all of it. Continuous integration runs the same steps on every pull request, and
again on `main` before it publishes the web image.

| Suite | Where | What it covers |
|---|---|---|
| Unit and screen tests | `__tests__` | Dates, filters, words, storage, copies, each screen's behavior |
| Browser tests | `e2e` | The built web app in Chrome: the main tasks, reloads, keyboard, 14 window sizes, automatic accessibility checks in light and dark |

Useful ones to know:

- `savedForever.test.ts` lists every id and migration that has shipped. If it fails, a change would
  break someone's saved check-ins.
- `stores.test.ts` runs the same behavior against SQLite and IndexedDB.
- `unsavedTabs.test.ts` and `edits.test.tsx` cover text that is not saved yet: several tabs, reloads and a check-in
  changed elsewhere meanwhile.
- `wheelLabels.test.ts` checks that every word fits its wedge in both languages, at the size each phone gives the wheel.
- `fit.spec.ts` comes to every state of the check-in screen on each size of phone, with a browser's bars, from the home
  screen and on its side. It checks that nothing scrolls, nothing is hidden, Save can be tapped and the wheel stays put.
- `icons.test.ts` and `nativeBuilds.test.ts` check the icons, the app's identity, and that no build starts by itself.
- `designRules.test.ts` keeps colors and type in the theme, and how the app looks apart from what it saves. Each failure
  says what to do instead.
- `pictures.test.tsx` checks that a phone can draw every picture in the library and that the app has the newest ones.
- `locales.test.ts` checks that both languages have the same strings, that none is missing and none is unused.

- `demoAssemble.test.ts` and `demoHelper.test.ts` try what the demo is made of on repositories of their own: two at once,
  conflicts, going back, and what waits for Nathan. `deploy/demo/test.sh` tries the server's script on a pretend server.

The browser tests marked `@demo` run before each publish of the demo. Three of them need a demo build and are skipped on
any other (`docs/demo-deployments.md`).

To test a running container: `SITE_URL=http://127.0.0.1:8080 npm run test:web`.

## Large journals

Measured in Chrome on a desktop computer in December 2026, from opening the page to a readable journal:
about 0.2 s with 1,000 check-ins, 0.3 s with 5,000 and 0.5 s with 10,000. The move from the older browser
storage happens once and took 2.5 s with 10,000.

## Another year

On December 31, 2026 every unit test also passed with the clock set to January 1, 2027. In Chrome, the week over the wheel ran from
one year into the next, and Journal and Patterns named the older months with their year. To repeat it on Linux:

```
faketime '2027-01-01 00:20:00' npx jest
```

## What still needs a phone

No test here runs on iOS or Android. Before a release, check these by hand on both:

- Opening the app over an earlier version with check-ins in it.
- The check-in screen on a small and a large phone, with the usual text size and a large one.
- The icon in light, dark and tinted on an iPhone, themed on Android, and the opening screen in both.
- Turning, throwing and catching the wheel, and its clicks.
- VoiceOver and TalkBack on the wheel, the finder and the journal.
- The largest text size, and Reduce Motion.
- Pages over pages: add a note, change words, share from a check-in, the Android back button.
- Closing the app halfway through a check-in, and halfway through a change to a saved one.
- Backups, as listed in `docs/backups.md`.
- Speaking a note, the daily reminder, saving and restoring a copy, sharing text.

## What GitHub runs, and when it does not repeat it

Every pull request needs all of `ci.yml`: types, lint, unit tests, every browser test and the container, and `main` asks for the
same five checks as before.

The browser tests and the container are the long ones. When the same app already passed one of them in the last 24 hours, on any
pull request here, it is not run again: `scripts/ci/ran.js` finds that run in GitHub's records, and the summary links to it. The
same app means every file a web build, a browser or the container could read, by its id. So a pull request that changes a guide, a
unit test, a script or iPhone code takes about two minutes, and one that changes the app runs everything. A file the script does
not know counts as part of the app. Only a check that really ran counts, never one that was passed on. To run everything anyway,
run the checks again by hand.

The browser tests use both processors of the machine, so they take about half the time for the same minutes.

After a merge, "Web image" needs those checks to have passed before it publishes. It asks `scripts/ci/tested.js` whether they
already did, on exactly these files. The answer is yes only when all of this is true:

- The push is the merge of one pull request from this repository into `main`, and the run was not started by hand.
- The newest checks of that pull request's last commit all passed, none skipped. They are its own: the run names the pull request,
  and the commit it tested is that last commit joined to the `main` it was merged into.
- Each of the three ended in the last 24 hours. When only a failed one is run again, the others keep the time they really ended.
- The Git tree they ran on is the tree now on `main`. A pull request is tested as it would look once merged, and the run's name has
  the id of that commit. A tree covers every file, so the workflows, the packages and the tests are the same too.

When anything differs, or GitHub does not answer, every check runs. The summary of the run says which it was and why. A second
merge soon after another one runs everything, because its pull request was tested without the first. To run everything whatever
the answer, start "Web image" by hand or run it again.

## On an iPhone that is not there

When something native changes (`modules/`, `app.json`, the packages, the icon), the "iPhone" check builds the app with Xcode on GitHub's own
Mac, once for a real iPhone and once for the simulator. Then it drives the app in simulators side by side (`e2e-ios/`): the list of
open apps, Control Center, a note with its cursor and keyboard, the words that were picked, the place on a page, dark, the largest letters,
Spanish, a small phone and an iPad. `scripts/native/read.swift` reads the words in the pictures, so a note that shows where it should not
fails the check. The pictures stay with the run for a week.

Nothing is signed, no secret is used and nothing goes to Apple or Expo. What it builds runs on no phone. No merge waits for it. In a
private repository a minute on a Mac costs ten times one on Linux, so there it starts only by hand: Actions, "iPhone", Run workflow.

A simulator has no haptics, microphone, calls or real speed, and VoiceOver does not speak in it. Those need a phone
([iphone-testing.md](iphone-testing.md)).
