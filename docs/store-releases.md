# The store pages

How the texts, the pictures and the website of Somatic Canvas are kept, and how they reach App Store Connect. What still stands between the
app and the public is in [release-readiness.md](release-readiness.md). Builds are in [ios-releases.md](ios-releases.md), and Android is in
[google-play.md](google-play.md).

**Nothing here submits, releases or builds.** The tool saves drafts, and with `--testflight` also what testers read, which they see at once. It can only reach the addresses in `scripts/store/api.js`, and a request to
submit, release, price or delete stops before it leaves the computer. Nathan does those on Apple's page. No workflow runs the tool, and
a pull request that changes it waits for Nathan.

## Where things are

| What | Where |
| --- | --- |
| What the App Store page says | `store/apple/en-US`, `store/apple/es-MX`, one file for each field |
| Identity, the version this release is for, categories and copyright | `store/apple/app.json` |
| The note for Apple's reviewer | `store/apple/review_notes.txt` |
| What testers read | `store/apple/testflight`, with What to Test under `builds/NUMBER` |
| Which pictures Nathan approved | `store/apple/screenshots.json` |
| What Google Play will say | `store/google` |
| Who publishes, the address and the contact | `store/site/site.json` |
| The privacy policy and the support page | [privacy-policy.md](privacy-policy.md), [support-page.md](support-page.md) |

These files are the only place for each text. Change one here and then save it, rather than typing on Apple's page.

## The commands

```
npm run store -- check
npm run store -- diff
npm run store -- save
npm run store -- save --testflight
npm run store -- pictures
npm run store -- pictures --upload
```

- `check` reads the files and says what breaks one of Apple's limits. After that it needs the key, and says what is different at Apple.
- `diff` shows each difference, Apple's text beside ours. It changes nothing.
- `save` saves the drafts, then reads them back. Before that it keeps Apple's old values in `.appstoreconnect/backups` in your home folder.
- `save` and `pictures` stop when the draft at Apple has another version number than `release` in `store/apple/app.json`, or when that differs from
  the app. The tool cannot change the number. For a new release, make the version at Apple by hand, then change `release`.
- When someone changed a field on Apple's page since the last save, `save` stops, says which, and saves nothing. Bring the new words into the file,
  or add `--replace FIELD` when the file is the right one.
- `save` leaves the TestFlight texts alone unless you add `--testflight`.
- `pictures` checks the approved pictures. With `--upload` it sends those that Apple does not have. It never deletes one.

A web address is opened before it is saved, and one that does not answer is not sent.

## Setting it up on a computer

The key is never in this repository, and `.gitignore` refuses every `.p8` file. In App Store Connect, under Users and Access, Integrations,
make a team key with the role App Manager. Put this in `.appstoreconnect` in your home folder, readable by you alone:

```
.appstoreconnect/config.json
.appstoreconnect/private_keys/AuthKey_KEYID.p8
```

```json
{ "keyId": "KEYID", "issuerId": "ISSUER-ID", "keyFile": "private_keys/AuthKey_KEYID.p8" }
```

The backups in it also hold the name, email and phone number of the review contact.

Keep the folder out of OneDrive and every other synced place. One key opens every app of the account, so the tool stops when the app it finds
is not the one in `app.json`. If a key may have been seen by someone, Nathan revokes it on the same page and makes another.

## The pictures

Apple wants 1320 by 2868 for the iPhone and 2752 by 2064 for the iPad on its side, with nothing see-through. Each language has eight.
The iPad stands so close that only a part of its screen shows, so the words in it can be read on a phone. Take its captures on its side.
The land behind them goes on from one to the next, from sunrise to night, and comes from the app.

```
npm run build:web
node scripts/store/shots/shoot.mjs
node scripts/store/shots/compose.mjs browser
```

That makes `test-results/store/browser-sheet.png` from a browser, with made-up check-ins. It is for judging the layout. Those pictures show a
browser, so they never go to Apple.

**The real ones come from an iPhone and an iPad.**

1. Use a device with no real check-ins, or a simulator. The people, notes and places in `scripts/store/shots/scenes.mjs` are the ones to type in.
2. Take the eight screens in each language, with Apple's own screenshot. Any recent iPhone and any iPad will do: the layout keeps the
   shape of the screen and never stretches it.
3. Put them in `test-results/store/native/en-US/iphone`, and so on, with the names from `scenes.mjs`.
4. Run `node scripts/store/shots/compose.mjs native` and look at `test-results/store/native-sheet.png`.
5. Nathan looks at the sheet. Once he approves it, copy the pictures to `store/apple/screenshots` and list each with its SHA-256 in
   `screenshots.json`, with `"native": true`. A picture that is not listed, or that changed after, is refused.

Without a Mac there are two ways to a simulator: an EAS simulator build, or a macOS runner at GitHub. Both may cost money and the first is a
native build, so each needs Nathan's word.

## The app preview

The 26 second film is a good plan for the story and cannot be sent. Apple's rule 2.3.4 allows only footage of the app itself,
and the file differs from the format Apple takes:

| | The film | Apple, iPhone | Apple, iPad |
| --- | --- | --- | --- |
| Size | 1080 by 1920 | 886 by 1920 | 1600 by 1200, on its side |
| Length | 26 seconds | 15 to 30 seconds | The same |
| Frames a second | 30 | Up to 30 | The same |
| Video | H.264 at 1.5 Mbps | H.264 at 10 to 12 Mbps | The same |
| Sound | AAC at 192 kbps | AAC stereo at 256 kbps | The same |
| What it shows | The app drawn in a browser, with scenes around it | The app, recorded on a device | The same |

1080 by 1920 is a size for iPhones with a home button. To make one that fits, record the screen of an iPhone with a made-up journal: turn the wheel,
pick a feeling and a sensation, save, open the journal, open Patterns. Cut it to 26 seconds, with titles in Jost over the
recording and no hand, phone or scene that the app does not show. A preview is optional, and the page can go out without one.

## The website

The website is one day, from sunrise to night, with the wheel and the land as the app draws them. Take those first: `node scripts/store/shots/shoot.mjs`, then `node scripts/store/shots/compose.mjs land`.

`node scripts/store/site.mjs` makes a draft in `test-results/store/site`: a first page, the privacy policy and the support page, in English and
Spanish. They load nothing from anyone else. When `site.json` is filled in, `--final` makes the real one. The date is written like `2027-01-31`. While the phones on the first page
come from a browser, it also needs `browserPictures` to be `true`, which is Nathan's to say. Without `testflight` and without a store there is no button. The tool puts nothing online.

`node scripts/store/site-check.mjs` then opens every page in both languages, light and dark, at six widths. It looks for what a screen reader or a
keyboard cannot use, missing files, requests to anyone else and movement with Reduce Motion, and measures the first page on a slow phone.
It does not replace looking at the pages.

The name comes from `store/apple/en-US/name.txt`, and the address, the email and the publisher from `site.json`, so a new name or a domain of its own is
changed there once. Apple gets the addresses of the pages only after `checked` repeats both the address and the email, word for word: someone opened
that address, and a message to that email arrived. Changing either one holds them back again. Until then every command says that they are held back, and a text that has one of them stops it.

## When something is refused

| What it says | What to do |
| --- | --- |
| 401 | The key, its ID or the issuer ID do not belong together, or the clock of the computer is wrong |
| 403 | The key's role is too small, or an agreement waits for the Account Holder |
| 409 on a field | Apple's words come with it. What belongs to the same form was not saved either, such as the subtitle with the name. The rest was |
| "Someone changed this at Apple" | See `--replace` above |
| A save that turned out wrong | The values from before are in `.appstoreconnect/backups`. Put them in the file and save again. A field that was empty has to be emptied on Apple's page |
