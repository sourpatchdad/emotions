# Testing build 5 on an iPhone

About an hour, in this order. The first part decides whether build 5 goes to the outside testers. The long list with every change is in
[next-build.md](next-build.md).

**Before you start.** Save a copy in Settings and send it to Files. Update from TestFlight over the app you have. Never delete the app: your
check-ins go with it. Write down the phone, the iOS version and what fails.

## Already known, no need to report

These are wrong in build 5 and corrected for the next one. Look only if you want to see them.

- VoiceOver: a double tap on the wheel picks another word than the one just read. "Choose this", over the wheel, picks the right one
- The field under "I'm not sure" stops at 60 letters, so the safety message can miss the end of a long sentence
- The keyboard can cover part of Save on a page that slides up
- A page turns white for a moment as it closes, which shows most in dark mode
- Light or Dark in Settings does not reach the keyboard and the questions iOS asks
- Speak fails when the app is in another language than the phone, and music stays silent after it
- A check-in begun in the evening and saved the next morning, with the app open all night, gets the time of the morning
- Times ignore the 24-Hour Time switch of the phone
- An iPhone in Spanish asks for the microphone in English

## 1. Nothing is lost (15 minutes)

- [ ] After the update, the number of check-ins is the same. Open an old one: its words, note and time are right
- [ ] Your reminder is still on, at its time
- [ ] Save a new check-in with two taps. Close the app from the app switcher and open it: it is there
- [ ] Change the note of an old check-in and tap Save. Close and open the app: the change is there
- [ ] Pick a word, write half a note, wait two seconds, and close the app from the app switcher. Open it: both are there
- [ ] The same with half a change to a saved check-in
- [ ] Save a copy to Files. Delete one made-up check-in, then restore the copy: it is back, and nothing is there twice
- [ ] Restore a photo or a PDF in its place, and cancel once: the app says what happened and nothing changes

**If one of these fails, stop and write down what you did. Build 5 goes no further.**

## 2. Every day (15 minutes)

- [ ] Turn the wheel slowly, then throw it. It follows the finger, slows down by itself, clicks on each word and stops on one
- [ ] Throw it and stop it with a finger, ten times. Does it jump as you go on turning?
- [ ] Open and close Fear, the largest family, five times. Does it stutter?
- [ ] Hold a word to read it, then let go. Nothing is picked
- [ ] Pick three words, add a note, who and where, and save
- [ ] Write a note with the keyboard up. How much of Save can you see?
- [ ] Journal: scroll far back, open the calendar, search for a name, filter by a feeling
- [ ] Patterns: tap a day, a feeling and a place on the body, then all time
- [ ] Swipe down a page with an unsaved change: it asks, and the page does not get stuck

## 3. Outside the app (10 minutes)

- [ ] Share one check-in as a picture with Messages. Notes, people and places are out until you switch them on
- [ ] Cancel a share: nothing says that it was shared
- [ ] Set the reminder two minutes from now, lock the phone, and wait. It arrives once and says nothing about a feeling
- [ ] Tap Speak, allow it, and say two sentences. Refuse it once on a phone that was never asked
- [ ] Let someone call you while you speak a note. What was said until then stays
- [ ] Call and text under the safety message open the phone and Messages with 988. Do not call or send

## 4. Seen and heard another way (15 minutes)

- [ ] Dark mode in iOS, then Dark and Light in Settings
- [ ] Spanish in Settings: each tab, a saved check-in, the page to share
- [ ] Settings of iOS, Accessibility, Larger Text, to the largest: each tab, a saved check-in, the page to share. Note what is cut off and
  whether Save can be reached
- [ ] VoiceOver: save a check-in with "I'm not sure", find it in the journal and read it. Is "Saved" heard?
- [ ] Reduce Motion: the wheel stops at once and pages change without sliding

## 5. If you travel or have another phone

- [ ] Change the time zone with the app open behind another, come back, and look at a time in the journal. Close and open the app and look again
- [ ] The smallest iPhone at hand: Save is in sight with three words picked
