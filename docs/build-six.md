# Build 6, the candidate

What the next build would bring, what is still uncertain and what only a phone can show. As of January 1, 2027. Nothing has been built: Nathan
decides when, and build 5 stays with the internal testers until then. [next-build.md](next-build.md) has the lists to go through on it.

## In short

Build 6 is build 5 with its known faults on the iPhone corrected and the layouts for the iPad. No package is added and no permission is asked
that was not asked before. Check-ins are saved exactly as before, so an update converts nothing and a copy opens in both directions.

It is ready to be built for internal testing. It is not ready for the public: the app has no link to the privacy policy until the website is
open, and nobody has tried the corrections on an iPhone.

## What is in it

In `main`, after build 5 (`c7dbec4`):

| Change | Pull request | Seen by |
| --- | --- | --- |
| The layouts for the iPad | #94 | A browser, at the sizes of an iPad |
| The microphone asks in Spanish on a phone in Spanish | #98 | Nobody: it is a build setting |
| A long sentence is read to its end, so the safety message is not missed | #99 | Tests, a browser |
| Save stays over the keyboard, a page closes whole, and the keyboard and the questions of iOS follow Light and Dark | #100 | Tests and the code of iOS |
| VoiceOver picks the word it read. A hand can stop a thrown wheel. Speaking ends well, and music comes back | #101 | Tests and the code of iOS |
| A check-in keeps the time it was begun, and times follow the 24-hour switch | #102 | Tests, a browser |
| Spanish sentences that were wrong around a name | #105 | Tests, a browser |

#95, #96, #97 and #104 are documents, the website and the store pages.

Approved, and not in `main` yet. They wait for a check that GitHub does not start at the moment:

| Change | Pull request | Seen by |
| --- | --- | --- |
| A day without a feeling shows in the year, and titles stay whole in large letters | #106 | Tests, a browser |
| VoiceOver says what a double tap did, and that something was saved or deleted. Speaking stops as a page closes. Dragging puts the keyboard away. Save stands right on the keyboard, also when it comes up while someone writes. A time nobody chose goes when its check-in is taken back | #107 | Tests, a browser |
| Tap a tab again, or the clock, to go to the top. The day and the time click as they turn. A saved note can be held and copied | #108 | Tests, a browser |
| The list of open apps shows the opening screen and not what was written | #110 | Nobody: it is Swift. Its types were checked against stand-ins for iOS, and Xcode has not compiled it |

## Risks

| Risk | How likely, how bad | What to do |
| --- | --- | --- |
| The build does not compile, because of the Swift in `modules/privacy-cover` | Unlikely. It costs a build and nothing else | Leave the branch out if it does. Nothing depends on it |
| The cover stays over the app, or comes too late for the picture of iOS | Unlikely. It would be the first thing anyone sees | First on the list below. It goes out with one branch |
| Save does not stand right on the keyboard. The app works out its room itself now, and only on an iPhone | Unlikely. It would show at once | Part of the list below. It goes out with one commit |
| VoiceOver says something twice, or not at all | Possible | Listen to the five moments below |
| The page that slides up does not open again right after it closed | Possible, as before. Annoying | Ten quick taps on Settings |
| The iPad has not been seen on an iPad | Certain | The list for the iPad in [next-build.md](next-build.md) |
| The Spanish and the safety message were not read by someone who would know | Certain | Nathan finds a person for each. It does not hold up an internal build |
| A damaged check-in makes a whole copy unreadable | Rare. Bad for that person | Not in build 6 unless Nathan says so, as it changes how copies are read |
| A change to a saved check-in waits unseen after iOS closed the app | Sometimes. It is there when that check-in is opened | A small "Not saved yet" in the journal. Nathan decides |

## What only a phone can show

In this order. Everything in [iphone-testing.md](iphone-testing.md) is gone through again after it.

- [ ] It opens over build 5, and every check-in, the reminder and a half-written note are there
- [ ] Open a check-in and go to the list of open apps, from another app: the opening screen is there and no words. The same from a page that
  slid up, with the keyboard up, in dark mode, and with Light or Dark chosen in Settings
- [ ] Come back: the app is there at once, the keyboard and the cursor are where they were, and the first tap counts
- [ ] The cover does not come over Control Center, the question for the microphone or the sheet to share
- [ ] Write 30 lines. The line being written stays over Save, and so does one tapped in the middle
- [ ] Save over the keyboard: a new note, the first letter of a change, the emoji, a keyboard of its own, a phone with a Home button
- [ ] Drag a page down with the keyboard up: it goes with the finger, and no gap stays under it
- [ ] Close Settings and tap its button again at once, ten times
- [ ] VoiceOver: a double tap on a family, on a feeling in it and on a sensation. Save from the note and from "I'm not sure". Delete. Two fingers
  drawn in a Z close a page
- [ ] Speak, then lock the phone, go Home, get a call, take out an AirPod. The orange dot goes, the words stay, and music comes back
- [ ] The time follows the 24-Hour Time switch, both ways, in English and Spanish
- [ ] Dark chosen on a phone that is light: the first moment, the keyboard, a question, the sheet to share
- [ ] Throw the wheel and catch it twenty times. Pull down Control Center while it turns
- [ ] Turn the day and the time slowly and fast: one click for each row, and none by itself
- [ ] Tap the clock in Journal, Patterns, Settings and an open check-in
- [ ] Leave a check-in begun overnight and come back in the morning

## Before the public

1. The list above passes on an iPhone, and the one for the iPad on an iPad, or the iPad waits for a later version.
2. The name is settled, the website is open and the link to the privacy policy is in the app. That needs one more build.
3. Someone who speaks Spanish has read the Spanish, and a professional the safety message.
4. Nathan answers the questions of the App Store that only the owner can, and sends it in himself.
