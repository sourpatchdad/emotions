# Answers for the stores about privacy and health

Recommended answers, with the reason for each. **Nathan reads, decides and gives them.** No tool sends any of this, and nobody else
may. The code was read on December 31, 2026. [privacy.md](privacy.md) is the longer description.

## What the code does

| Part | What was found | Where |
| --- | --- | --- |
| Check-ins | SQLite on the phone, in the app's own storage | `src/storage` |
| Network | One `fetch`, for the web demo to ask its server for the newest build. Phone builds leave that file out | `src/ui/demoBuild.ts` |
| Analytics, ads, tracking, crash reports | None, and no package that does it | `package.json` |
| Accounts | None, so there is no account to delete. Each check-in can be deleted, and deleting the app deletes the rest | `src/storage` |
| Microphone and speech | Only after a tap. The phone must recognize speech on the device, or the app does not listen | `src/speech/dictation.ts` |
| Reminders | Made on the phone. No push token is asked for | `expo-notifications` |
| Sharing | A picture or text, through the sheet of the phone, after the person saw it | `src/features/sharing` |
| Save a copy | A JSON file, not encrypted, where the person puts it | `src/features/backup` |
| Backups of the device | iOS may include the check-ins. Android leaves them out of its cloud backup | [backups.md](backups.md) |
| Photos | Never opened. The sentence is there because a library is able to, and Apple asks for it | `app.json` |
| Encryption | None of its own | `ITSAppUsesNonExemptEncryption` is false |

Apple's reasons for certain system functions (file dates, disk space, user defaults) are declared by React Native and the Expo packages in
their own privacy files, all with tracking off. Apple took builds 2, 3 and 5 without a complaint about them.

## Apple

| Question | Recommended answer | Why |
| --- | --- | --- |
| App Privacy | Data Not Collected | Apple counts data as collected when it leaves the device for the developer or a partner. None does. Mail that someone writes to support is outside the app |
| Tracking | No | There is nothing to track with |
| Encryption | No, beyond what is exempt | Already in the build |
| Content rights | No content of others that needs rights | Words, pictures and icon were made for the app. Jost and Karla have an open license. Nathan confirms it |
| Regulated medical device | No | It names feelings. It does not diagnose, score, treat or advise |
| Trader in the European Union | Nathan decides | It depends on whether he publishes as a business. A trader's address, phone and email are shown in public there |
| Age | 13+, as it is now | The app speaks of hard feelings and, in one place, of crisis help |
| Accessibility labels | Leave empty for now | They are optional, and no one has gone through the main tasks on a device with each of them |

If that last one is done later, these are the likely ones: VoiceOver, Larger Text, Dark Interface, Differentiate Without Color Alone, Sufficient Contrast and Reduced Motion.
Browser tests cover much of it. Apple wants the common tasks to work on the device, so each waits for that. Captions and audio descriptions do not apply.

## Google

| Question | Recommended answer | Why |
| --- | --- | --- |
| Data safety | No data collected, no data shared | The same reason. Sharing that a person starts does not count |
| Privacy policy | The same address as for Apple | Google asks for it even when nothing is collected, and wants a link to it inside the app too |
| Health apps | Say that it has a health feature, in the group closest to mental wellbeing | The store page speaks of feelings and the body. Saying "none" may not match it. It is not a medical device |
| Ads | None | |
| Access | Everything opens without an account | |

## What does not fit yet

- The app has no link to its privacy policy, and Apple and Google both want one inside the app.
- The privacy policy has no date, its email is not checked, and no lawyer has read it. It promises to delete a message when someone asks.
- The safety message has not been read by a professional. It is the sentence with the most weight in the app.
