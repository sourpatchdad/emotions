# Android, from the account to the first testers

The plan for building and trying the Android app. What Google Play wants is in [google-play.md](google-play.md). **Nothing here starts before
Nathan says that the account is ready. Nathan allows each build, and only Nathan gives one to people.**

## Where it stands

| What | State |
| --- | --- |
| The code | The same app as on the iPhone. Two files are only for Android, both for sharing a picture |
| Tried so far | An Android 11 emulator, on January 1, 2027: saving, changing and sharing a check-in as a picture |
| Never tried | A real phone, a tablet, Android 12 to 16, TalkBack, a reminder, speaking a note, an update over an older version |
| Name | `com.nbnstack.emotions`. It can never change after the first upload |
| It asks for | The microphone, after a tap on Speak. Notifications, when a reminder is set. Vibration for the clicks. No files, no photos |
| Android versions | From 7 (API 24). It targets 16 (API 36) |
| Builds | `preview` makes an APK to install by hand, `production` the AAB for the store. Neither was made for a phone yet |

## Phase 1: the account (Nathan)

- [ ] Register, prove the identity and pay once. First settle personal or organization, which
  may not be a free choice for this app ([google-play.md](google-play.md))
- [ ] See whether the closed test applies: 12 people for 14 days in a row, for personal accounts made after November 13, 2023
  ([Google](https://support.google.com/googleplay/android-developer/answer/14151465))
- [ ] Register the name `com.nbnstack.emotions` under Android developer verification. Google
  [brings it to all countries in steps from January 2027](https://developer.android.com/blog/posts/android-developer-verification-2027).
  Without it a phone may refuse an app that came by link. A cable and `adb` still work
- [ ] Name one real Android phone for the first test, with its Android version

## Phase 2: the first build on one phone

1. Nathan allows one `preview` build. Expo makes the signing key. Nathan saves a copy of it outside the repository.
2. Compare the permissions of the built file with the list in `app.json`.
3. Install it with a cable, so that verification is not in the way: `adb install NAME.apk`.
4. Go through "On every phone" below. Fix what fails in the code and in the emulator first, so that each build counts.

The APK and the app from Google Play can have different keys. Then one does not install over the other, and removing the first deletes its
check-ins. So whoever tries the APK writes only made-up check-ins in it.

## Phase 3: Google's internal test

1. Nathan makes the app in Play Console and allows one `production` build. The first AAB goes up by hand.
2. Up to 100 people by email, with no long review. Start with Nathan and the person who asked for Android.
3. Install from the store's link, write check-ins, then put a second build over it. Every check-in has to be there. This is the first real
   test of an update.
4. Read the report Play makes of each build (crashes, accessibility, screen sizes).

## Phase 4: the closed test

Ask 15 to 18 people, because someone leaves. Google asks later what they said and what changed, so keep their words in
[feedback.md](feedback.md), without names and never with a real check-in. Count three weeks. Production access is asked for after it.

## The phones

Five kinds find most of what can go wrong. An emulator can stand in for the ones marked so, and the report says which was used.

| Phone | Why |
| --- | --- |
| A Pixel with Android 16 | Google's own system, edges up to the glass, the newest speech on the phone |
| A Samsung with Android 14 or 15 | The most used. Its own battery rules can hold back a reminder, and its fonts can be larger |
| A small or cheap phone with 3 or 4 GB, Android 12 or 13 | How smooth the wheel is, and memory while a picture is drawn |
| Android 11 or older (emulator) | Before 13 the app cannot be sure that speech stays on the phone, so Speak opens the keyboard's own microphone |
| A tablet or an open foldable (emulator first) | The layouts made for the iPad appear here too. Android 16 turns the app on a large screen although `app.json` says upright |

## On every phone

**If one of these fails, no one else gets the build**

- [ ] A check-in is saved and is still there after the app was closed, the phone was restarted, and a new build was put over it
- [ ] Changing a saved check-in brings up Save, and Save stays above the keyboard with each kind of keyboard
- [ ] Half a check-in is still there after the system closed the app. In the developer settings, "Don't keep activities" forces it
- [ ] Save a copy to a folder, remove the app, install it, restore: everything is back. The same with a copy from an iPhone
- [ ] In flight mode everything works
- [ ] It asks for no permission until it is needed. Saying no leaves the app usable

**The phone's own ways**

- [ ] Back, as a button and as a swipe from each edge: out of a family, a page over a page, a page, and then the app. Words are never lost
- [ ] A swipe from the edge does not turn the wheel
- [ ] The wheel follows the finger, coasts, can be caught and clicks for each word, also on a screen with 120 Hz
- [ ] Nothing is under the status bar, the camera or the three buttons
- [ ] The largest font and the largest display size together: nothing is cut off
- [ ] Dark, and "Remove animations" on
- [ ] The icon in round, square and themed form, and the opening screen
- [ ] Spanish of Mexico and of Spain

**The reminder**

- [ ] It arrives with the app closed, after a restart, and after a night with the phone lying still. Android may be some minutes late
- [ ] Each weekday has its own time, a day left out stays quiet, and a changed time zone follows
- [ ] On Samsung: with the app in "Sleeping apps" too. If it stays away there, the app has to say so

**Sharing and speaking**

- [ ] A picture to Messages, Gmail, WhatsApp and the gallery. The letters are right, the painting is whole, and the picture is not empty
- [ ] Ten check-ins in one picture on the cheap phone, without the app closing
- [ ] The app says only that the sheet opened, because Android does not tell what was picked
- [ ] Speak on Android 13 and newer, in English and Spanish, and in flight mode. Without the language on the phone, the app says what to do

**TalkBack**

- [ ] Pick a word with the volume keys or by swiping up and down, save, and read it back
- [ ] Each page says its name, and nothing behind it can be reached
- [ ] The small drawing behind a shared picture is never read out

## Done means

Every line of the first group passed on three real phones, one of them a Samsung. An update over an older build kept every check-in. No crash
was left open. Until then no text anywhere says that the Android app works.

Write the phone, its Android version, the build, the date and what failed under "Builds so far" in [ios-releases.md](ios-releases.md), or
in a list of its own once there are several.
