# Sharing the picture from the phone apps

## iPhone

The iPhone app draws the same picture as the web demo and hands it to the share sheet. It took no new package and no permission.

- `SharePicture.tsx` draws the marks that `card.ts` lays out, with `react-native-svg`. The browser draws the same marks on a canvas.
- It is drawn on light paper or dark, and with or without the body (`BodyOn` in `src/ui/art/Body.tsx`). The body fades into the paper under a
  strip of it, and not with a mask, which a phone may leave out when it makes a PNG.
- `faces.ts` holds the widths of the letters, so lines break in the same places. Make it again when a font changes.
- `Easel.ios.tsx` keeps the drawing out of sight while it becomes a PNG. `reportFile.ios.ts` writes the file and opens the sheet.
- The file is in the app's own cache, in a folder of its own. It is deleted when the sheet closes, and at the next start if the app
  was closed first.
- If the picture cannot be made, the page says so and text still works. A long period starts as text.

**No permission for Photos.** The share sheet itself needs none. Only its "Save Image" does, because it adds to Photos in the name of
the app, and iOS can close an app that gives no reason for it. So "Save Image" is left out of the list. A person can still save the
picture to Files or send it anywhere. To bring it back, `app.json` needs `NSPhotoLibraryAddUsageDescription`, in both
languages, and iOS then asks the first time.

It has never run on an iPhone. [next-build.md](next-build.md) lists what to look at.

## Android

Android shares the same picture, drawn by the same code (`phonePicture.ts`). Its built-in sheet takes no file, so the picture goes through
`expo-sharing` (from Expo, MIT). Three things differ from an iPhone:

- `Easel.android.tsx` keeps the drawing on the screen, small and too faint to see. Android makes no picture of a drawing that is clear or cut away.
- `reportFile.android.ts` keeps a picture that was sent until the next one is sent or the app starts again, because the other app may still be
  reading it. One that was not sent is deleted with the page.
- Android never says what was picked, so the app says only that the sheet opened.

The package can also receive things from other apps. Its config plugin turns that on, and it is left out of `app.json`. A test checks that.
`react-native-view-shot`, `react-native-share` and Skia are larger and add nothing the drawing needs.

## Read for this

- https://reactnative.dev/docs/share
- https://docs.expo.dev/versions/latest/sdk/sharing/
- https://developer.android.com/training/sharing/send
- https://developer.apple.com/documentation/photokit/delivering-an-enhanced-privacy-experience-in-your-photos-app
- https://developer.apple.com/forums/thread/51377, https://developer.apple.com/forums/thread/766529 and https://developer.apple.com/forums/thread/91595 ("Save Image")
