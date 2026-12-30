# Backups and moving to another device

Check-ins are kept on one device. There are two kinds of copy: the one a person makes, and the one the
device makes by itself.

## The copy a person makes

**Save a copy** in Settings writes one JSON file with every check-in, and the person chooses where it goes.
**Restore a copy** adds the check-ins that are missing and changes none that are there. It works between
iPhone, Android and the web version. The file is not encrypted.

This is the only copy that works everywhere, and the only one the app can speak for.

## The copy the device makes

| | Default without a setting | What this app does | What follows |
|---|---|---|---|
| Android | Android backs up app data to the person's Google account | `android.allowBackup` is `false` in `app.json` | Check-ins are not in the cloud backup. A new or reset phone starts empty until the person restores a copy |
| iPhone and iPad | iCloud Backup and a backup to a computer include the app's documents | Left on | Check-ins are in those backups and come back when the person restores the whole device |
| Web version | The browser's data may be in a backup of the computer or phone | Nothing it could change | Depends on the device |

### Android

The setting covers everything the app keeps: check-ins, unsaved drafts and preferences.

On Android 12 and later it turns off cloud backup, and on phones from some makers it does not turn off the
direct transfer from an old phone to a new one. The app therefore promises nothing about that transfer and
says only that the cloud backup leaves check-ins out. Turning off the direct transfer as well needs a
separate rules file and a config plugin. That is not done: it would remove a move between two phones the
person has in their hands.

The cost is real. Someone who loses an Android phone and never saved a copy loses their check-ins.
Settings says so next to the privacy text.

### iPhone and iPad

iOS has no switch for a whole app. It has a mark for single files (`isExcludedFromBackup`), and Apple's
guidance is to use it for caches and other files that can be made again, not for a person's own documents.
It is guidance to the system rather than a guarantee, and saving a file again can remove the mark. SQLite
replaces its side files as it works.

So the app leaves iOS as it is and says that a backup may include check-ins. A person who wants them left out can
turn the app off in the iCloud Backup settings of the device. Whether Apple can read an iCloud backup depends on the
person's own Advanced Data Protection setting.

If the two systems should behave the same, there are two ways: mark the database on iOS and accept the
limits above, or turn Android backup on again and offer a choice. Both need a test on real devices first.

## What was checked

- The generated Android manifest has `android:allowBackup="false"` (`npx expo config --type introspect`).
- Saving and restoring a copy is covered by unit and browser tests.
- Nothing here was tried on a phone. Before a release: back up, reset and restore one Android phone and one
  iPhone, and move an Android phone to a new one by cable.

## Sources

- Android: https://developer.android.com/identity/data/autobackup
- Expo: https://docs.expo.dev/versions/latest/config/app/#allowbackup
- Apple: https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup
