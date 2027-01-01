# Releasing to TestFlight

How an iPhone build is made, sent to Apple and put in front of testers. [native-builds.md](native-builds.md) says what
is in the build settings and where the icons come from.

**Only Nathan decides on a build, a submission or giving one to outside testers.** Nathan runs it, or tells a coding agent to run
exactly that one. No workflow or script does, and nothing else counts as permission. It is for a milestone worth installing, not
for each merge. Nothing on the web demo and no merge into `main`
changes the installed app. Each build uses part of the
Expo plan and a build number, and each submission can reach testers.

## The app at Expo and Apple

| What | Value | Where it is set |
| --- | --- | --- |
| Expo project | `@sourpatchdad/emotions` | `app.json` (project id) |
| Bundle identifier | `com.nbnstack.emotions` | `app.json` |
| App Store Connect app ID | `6854237732` | `eas.json`, `ascAppId` |
| Apple Team ID | `KV634PS378` | `eas.json`, `appleTeamId` |

These are public names, not secrets. Keys, certificates, passwords and Apple accounts stay with Expo and Apple. Never
write one in this repository, an issue or a pull request.

## Before a build

1. Everything meant for the build is merged into `main`, and the "Web image" run for that commit passed.
2. [next-build.md](next-build.md) says what the build brings and what to look at on a phone. The lists for the build before it are done, and what failed is fixed.
3. The folder is on `main` with no changes of its own. Expo uploads the files as they are in the folder, committed or not.

## Build and submit, from Windows

In PowerShell:

```powershell
cd C:\Users\Natha\Code\emotions
git switch main
git pull --ff-only
git status --short
npx eas-cli@latest build --platform ios --profile production --auto-submit
```

`git status --short` prints nothing when the folder is clean. The build runs at Expo, so no Mac is needed. When it is
done, Expo sends it to App Store Connect. Apple then processes it and writes an email with the result.

An upload is not an acceptance. A build counts as good only after Apple says it finished processing.

## Submit a build that already exists

When the build worked and only the submission failed, do not build again. Send the newest one:

```powershell
npx eas-cli@latest submit --platform ios --profile production --latest
```

Or name one by its ID:

```powershell
npx eas-cli@latest build:list --platform ios --limit 5
npx eas-cli@latest submit --platform ios --profile production --id BUILD_ID
```

## Build numbers

- The version people see, such as 1.0.0, is in `app.json`. Raise it by hand for a new release.
- The build number is kept at Expo (`appVersionSource` is `remote`). Each production build raises it by one
  (`autoIncrement`). Do not add a `buildNumber` to `app.json`.
- A build that fails can use up a number. A gap does no harm. Apple refuses a number it has already received for the
  same version.
- To read the number without changing it: `npx eas-cli@latest build:version:get --platform ios --profile production`.

## Giving it to testers

In App Store Connect, open the app, then TestFlight.

- **Internal testers** are people on the App Store Connect team. They can have a build as soon as it is processed.
- **External testers** wait for Apple's beta review of the first build of a version.
- Write what changed and what to try in `store/apple/testflight/builds/NUMBER`, then save it ([store-releases.md](store-releases.md)).
- A build stops opening 90 days after its upload.

An update from TestFlight keeps the check-ins on the phone. Deleting the app deletes them, so save a copy in Settings
first.

## When Apple answers 403

On December 30, 2026 the submission of build 2 stopped with a 403 while Expo was checking that the app exists in App
Store Connect. The build itself was fine.

Without `ascAppId`, Expo signs in to Apple to look for the app, and creates it if it is not there. With `ascAppId` in
`eas.json`, Expo skips that step. After both numbers were added, the same build went through. They stay in `eas.json`,
so later builds have them too. If a 403 comes back:

1. Check that `submit.production.ios` in `eas.json` still has `ascAppId` and `appleTeamId`.
2. Sign in to [App Store Connect](https://appstoreconnect.apple.com) and
   [Apple Developer](https://developer.apple.com/account). Accept any agreement that is waiting. The Account Holder may
   have to do it.
3. Check that the Apple account may see this app and has the Admin or App Manager role.
4. Submit the same build again with `--latest`. Do not build again.

## Other problems

| What happens | What to do |
| --- | --- |
| `ITMS-90683`, a missing purpose string | Add the key Apple names to `ios.infoPlist` in `app.json`, with a true sentence. This needs a new build. |
| Apple says the build number was already used | Look in TestFlight first, because the build may have arrived. If it did not, make a new build. |
| The app was not found | Compare `ascAppId` and the bundle identifier with the table above. |
| Expo asks for an Apple sign-in, or its key was refused | Run `npx eas-cli@latest credentials --platform ios` and renew the App Store Connect key there. Expo keeps it. |
| The build fails while it installs or bundles | Read the log on expo.dev. To see it here, run `npm ci`, then `npx expo export --platform ios`. |
| A file is here but not in the build | Look for it in `.easignore`. |
| The build is not in TestFlight | Give Apple an hour, then look for its email with the reason. |

## An Android build to try

The same rule holds: only Nathan decides on one. This makes a file that installs from a link, with no store:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

The first time, Expo asks to make a signing key and keeps it. When the build is done, open its link on the phone and allow the
browser to install it. Google Play needs `--profile production`, a developer account and its own review, and none of that is set up.
A personal account opened after November 13, 2023 first needs a closed test with 12 testers for 14 days in a row
([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)), so start that early.

On January 1, 2027 it ran on an Android 11 emulator: a check-in was saved, changed and shared as a picture. No one has used it on a real
Android phone. Go through [testing.md](testing.md) on a phone before anyone outside has it.

## What is uploaded

`.easignore` says what stays behind: documents, tests, the history, private notes and review pictures. Expo reads it in
place of `.gitignore`, so a new rule there goes in both files. `__tests__/nativeBuilds.test.ts` checks that, and that no
file of the app is left out.

To see the upload without making a build, name an empty folder outside this one:

```powershell
npx eas-cli@latest build:inspect --platform ios --profile production --stage archive --output C:\Temp\emotions-upload
```

On December 30, 2026 the rules took the upload from 188 MB to under 1 MB.

## Builds so far

| Version | Build | Commit | Result |
| --- | --- | --- | --- |
| 1.0.0 | 1 | `99c3413` | Turned away by Apple while processing: `ITMS-90683`, no photo library note |
| 1.0.0 | 2 | `3a5411c` | Processed by Apple on December 30, 2026. The photo library note settled the first problem |
| 1.0.0 | 3 | `a92b630` | Made by Nathan around noon on December 31, 2026, and in TestFlight as Somatic Canvas. Apple approved it for outside testers |
| 1.0.0 | 5 | `c7dbec4` | Made on December 31, 2026, and processed by Apple the same night. Expo used up number 4 without making a build |

**Build 2 was the first baseline.** It is the first build with the finished journal, the picture set and the paintings
together, and the first one Apple processed. Compare later builds with it. Processed means Apple took it for TestFlight.
It is not an App Store review, and it says nothing about how the app behaves on a phone.
