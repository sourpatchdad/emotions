# Native builds and icons

## Builds are started by hand

The iPhone app is built by Expo (EAS) and tested through TestFlight. Nathan decides on every build and every
submission, and it starts from a computer. No workflow in this repository does either, no script in `package.json`
does, and `__tests__/nativeBuilds.test.ts` fails if one is added. [ios-releases.md](ios-releases.md) has the steps, what
to do when Apple refuses a build, and the builds so far.

- `eas.json` has the build profiles. `appVersionSource` is `remote` and production raises the build number
  by itself, so Expo keeps the count, not this repository. `eas.json` also has the two public numbers that say which app at
  Apple a build goes to.
- `.easignore` says what is not uploaded with a build. Expo reads it in place of `.gitignore`.
- `app.json` has the Expo project id and the bundle identifier, `com.nbnstack.emotions`. Both are public
  names, not secrets. Changing either makes a second app, and people's check-ins do not move to it.
- Certificates, keys and Apple accounts stay with Expo and Apple. `.gitignore` leaves out the files EAS
  can put here (`credentials.json`, `credentials/`, `*.p8`, `*.p12`, `*.mobileprovision`, `*.cer`).
- `NSPhotoLibraryUsageDescription` in `app.json` is there because Apple turned away the first upload without it
  (ITMS-90683). `expo-file-system` comes built, and an old part of it can open photos. The app never calls that part and
  never asks for photos, so nobody sees the note. Apple processed build 2 with it. Remove it once Expo ships that module without it.
- The Android package name is `com.nbnstack.emotions`, the same as on the iPhone. It cannot change once a build is on Google Play.
- Android builds ask for the microphone, notifications and vibration, never for files or for drawing over other apps. Packages add
  those by default, and `blockedPermissions` in `app.json` takes them out. A saved copy goes to a folder the person picks, which needs none.
  The same list takes out what `expo-notifications` adds for push messages, for where an install came from and for a number on the icon.
  The daily reminder is scheduled on the phone and uses none of it. After an update of Expo, compare the list with a new build.

## Icons

`node scripts/make-icons.mjs` draws every icon from the same wheel. Nothing in it is drawn by hand, so
one change reaches all of them.

| File | Where it shows | What is different |
| --- | --- | --- |
| `assets/ios/icon-light.png` | iPhone | The wheel on paper, with green in the corner. New since build 2 of 1.0.0 |
| `assets/ios/icon-dark.png` | iPhone, dark | The same wheel and colors on nothing. iOS puts its own dark tile behind it |
| `assets/ios/icon-tinted.png` | iPhone, tinted | Grays on black. iOS brings the color |
| `assets/adaptive-icon.png` | Android | The wheel on nothing, over the paper color in `app.json` |
| `assets/monochrome-icon.png` | Android, themed | One shape. Android brings both colors |
| `public/icons/`, `assets/favicon.png` | Web app and browser tab | A little more paper around the wheel |
| `assets/splash-icon.png` | Opening screen | Half the wheel, on light or dark paper |

The tinted icon has to be solid. Expo lays a clear one over white, and iOS then tints the whole square.

On Android 12 and later the opening screen shows only a circle 192 dp across, so the picture is 170 wide
there and 200 on an iPhone. At 200 the ends of the wheel are cut off.

`__tests__/icons.test.ts` checks the sizes, the clear parts, the colors and that circle.

## Icon Composer and Liquid Glass

Apple takes an app icon in two forms: flat pictures, or a layered `.icon` file from Icon Composer. Apple does
not require the second. For flat pictures, iOS 26 separates the wheel from its ground and adds the glass itself.

We use flat pictures for now:

- Expo takes one or the other. An `.icon` file in `ios.icon` replaces the light, dark and tinted pictures.
- Icon Composer runs only on a Mac. We work on Windows, where an `.icon` file can be neither made nor seen.
- The flat pictures come from a script, so anyone can make them again and a test can check them.

An `.icon` file is worth making when someone has a Mac for an hour. The wheel suits it: one layer for the inner
ring, one for the outer, over a paper ground. Expo has supported it since SDK 54, so the change here would be
one line in `app.json`. Look at it on an iPhone with iOS 26 and on one with iOS 18 before it goes out.
