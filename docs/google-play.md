# Google Play, prepared

Nothing is at Google yet. Nathan finishes the developer account when he is back in Denton, and no one opens another one. Until he says so, no Android build
starts and nothing is sent.

## What is ready

| Google wants | Where it is |
| --- | --- |
| Title, 30 characters | `store/google/en-US/title.txt`, and `es-419` for Latin America |
| Short description, 80 characters | `short_description.txt` |
| Full description, 4000 characters | `full_description.txt`. A test keeps it the same as Apple's |
| Privacy policy and support | The same pages as for Apple |
| Content rating, target audience and ads | Forms in Play Console that Nathan answers. The one for ads is in [privacy-answers.md](privacy-answers.md) |
| A link to the privacy policy inside the app | Not there yet. Apple wants it too |
| Data safety and Health apps | Answers to read in [privacy-answers.md](privacy-answers.md) |

## What has to be made

| Picture | Size |
| --- | --- |
| Icon | 512 by 512, PNG, at most 1 MB |
| Feature graphic | 1024 by 500, nothing see-through. The land and the name, without a phone |
| Phone pictures | 2 to 8, from an Android phone or emulator. 1080 by 1920 or larger. An iPhone's do not belong there |
| Tablet pictures | For 7 and 10 inches, when the tablet page is filled in |

## The way to the public

1. **Personal or organization, before registering.** Google asks for an
   [organization account](https://support.google.com/googleplay/android-developer/answer/13634885) for health apps, "such as medical apps", and its
   [idea of health](https://support.google.com/googleplay/android-developer/answer/13996367) takes in wellbeing. Whether a journal of feelings counts is not clear,
   and [someone reported](https://support.google.com/googleplay/android-developer/thread/314781479/app-status-rejected) an app turned away for it. An organization needs a D-U-N-S number, which can take up to 30 days, and does not need the closed
   test. Ask Google's support before paying, and choose the category with the same care.
2. **The account.** Nathan registers, proves who he is and pays once. A personal account shows the developer's name. For an account with
   sales, and for a company, it shows an address too. Read what becomes public before choosing.
3. **The app.** Make it in Play Console as `com.nbnstack.emotions`. That name can never change after the first upload.
4. **The key.** Let Google keep the key that signs the app, and let Expo keep the key that signs uploads. Save a copy of the upload key outside both.
   No key goes into this repository.
5. **A first build.** `preview` makes an APK to install by hand, and `production` makes the AAB for the store. Both profiles are in `eas.json` already.
   Nathan allows each one.
6. **The first upload** is by hand, in internal testing. Google's publishing tool works only after it.
7. **The closed test.** A personal account made after November 13, 2023 needs 12 testers who stay for 14 days in a row
   ([Google's rule](https://support.google.com/googleplay/android-developer/answer/14151465)). Count three weeks for it, and ask people before the account is ready.
8. **The public.** Ask for production access, answer the questions about the test, and release in steps.

The phones, the steps and the checks are in [android-testing.md](android-testing.md).

Check the Android version the build targets against Google's rule on the day. Since August 31, 2026 that has been API 36.

## Publishing by command, later

When the account is there, make a service account with release rights for this one app, and keep its file in the home folder beside Apple's.
The `store` tool can then save `store/google` the same way it saves Apple's: it reads, compares, keeps the old values and saves a draft. It should
never send to production.
