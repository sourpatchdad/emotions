# Privacy, in detail

The app says this in short in Settings, under Privacy. This page is for anyone who wants to check it.

## What is stored, and where

| What | iPhone and Android | Web version |
|---|---|---|
| Check-ins | SQLite database `feelings.db`, in the app's private storage | IndexedDB database in that browser, for that address |
| A check-in you started, or changes to a saved one, that you have not saved | A small key and value store in the app's private storage. Gone once you save, discard or clear them | `localStorage`, the same, one for each tab. `sessionStorage` holds a random number that tells tabs apart |
| Language, appearance, reminder, the day you last shared | A small key and value store in the app's private storage | `localStorage` |

Nothing in either column is sent to a server. The web version is downloaded from a web server, which
sees an ordinary request for files. The server's security policy lets the page talk to no other address.

What you type in a search field is not stored. That includes text that brings up the message about
getting help (`docs/safety-message.md`).

## What can leave, and only when you do it

- **Share** hands a picture or text to the app you pick. The web version downloads it, and can make a PDF.
- **Save a copy** makes a JSON file with every check-in. It is not encrypted.
- **Speaking a note** uses speech recognition that runs on the device. If the device or browser
  cannot do that, the app does not listen. The microphone on your keyboard belongs to the keyboard and
  follows its settings.
- **Reminders**, at most one a day, are scheduled on the phone and say nothing you wrote.

## What can delete check-ins

- Uninstalling the app.
- Clearing the browser's data for the site, or a private window closing.
- Deleting the web app from an iPhone's home screen. Each icon has its own check-ins.
- A browser short of space. The app asks the browser to keep them, and the browser may refuse.

A different browser, device or web address starts empty. Use Save a copy and Restore a copy to move.

## What the app does not protect against

- Someone who can unlock your device. The app has no lock of its own.
- The device's own backups. On iPhone and iPad, an iCloud or computer backup may include check-ins. On Android
  the app keeps itself out of the cloud backup. `docs/backups.md` has the details.

## Check it yourself

`grep -rnE "fetch\(|XMLHttpRequest|WebSocket|sendBeacon" src` finds one place, `src/ui/demoBuild.ts`.
A page of the demo asks its own server which build is the newest. It sends nothing about you, and only the demo does it. The
installed app does not have that file. Every browser test
fails if the page asks any other address for anything (`e2e/app.ts`).
