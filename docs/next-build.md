# What the phone builds bring

What build 5 has and what to look at in it, and what is in `main` for the build after it. Add a line here with every change a person can see or hear.
Nathan starts the build when he and Darleny are happy with the demo ([ios-releases.md](ios-releases.md)).

## Where things stand

| Build | From | What it is |
| --- | --- | --- |
| 3 | `a92b630`, December 31, 2026 | In TestFlight now. **Not for the public.** Save does not come up when a person changes a check-in they saved before |
| 5 | `c7dbec4`, December 31, 2026 | Processed by Apple, and open to internal testers. It has everything below |
| The one after 5 | Later | The first that can go public. It adds the layouts for the iPad and a link to the privacy policy |

There is no build 4. Expo used up that number without making a build.

Build 5 cannot be the public one. Apple wants a link to the privacy policy inside the app, the link needs the website, and the website opens only
when Nathan says so, now that build 5 is in TestFlight.

The iPad stays in the first release if the app passes a test on a real one. In build 5 an iPad still has the earlier layouts.

What testers read is in `store/apple/testflight/builds/5`, in English and Spanish ([store-releases.md](store-releases.md)).

## Everything since build 3

Every merge from `a92b630` to `c7dbec4` is in the table or in the line under it.

| Change | Pull request | Look at on the phone |
| --- | --- | --- |
| **Save comes up when a saved check-in is changed.** The words under "Change words", the calendar of the journal and "Show all" in Patterns open again too | #80 | Change an old note and save it. This is the reason for the build |
| Picked words stay where they are while another is held. Every word of a saved check-in is named | #72 | Pick three, open a family, hold words in it, then save with many picked |
| The first line over the wheel says that more than one word can be tapped | #71 | It is read in full, in English and Spanish |
| After a second word, a line says that more can be added, from any color | #77 | It shows after two words and leaves after the third. The wheel does not move |
| The feelings in Patterns glide to the next three, and the journal's calendar slides down over its check-ins | #73 | Arrows, a finger, and VoiceOver. With Reduce Motion both change at once |
| Each body word points at its own place, and what was felt all over colors all of the body. Small places have room for a finger | #73 | Hands, throat, eyes and chest, one after another |
| The body keeps one size beside many words, and each feeling of a day is named once | #85 | A day with many sensations |
| A check-in's painting stays in sight along the bottom of its page. Who and Where have their small pictures | #84 | A long note scrolls smoothly over it, and it reaches the bottom edge |
| A shared picture can be light or dark, and one check-in can show the body | #88 | "Body drawing" and "Dark", together and apart |
| The reminder has any time, the same every day or its own for each day of the week. Days can be left out | #91 | Everything under "The reminder" below |
| Spanish dates have the day before the month | #88, #91 | In Spanish: a check-in, the journal, a shared picture |
| The picture over the privacy words in Settings is a closed lock | #87, #90 | Clear in light and dark |
| The body, place and person icons have a whole outline | #69 | The end of each row in the journal, light and dark |
| Choices in Settings and on the page to share fit their rows better on small phones | #88, #91 | A small phone, in Spanish |
| Android shares a picture, and keeps Save above the keyboard | #81, #83 | Nothing on an iPhone. There is no Android build yet |

For the checks, the demo, the documents and the store pages, with nothing for the phone: #74, #75, #76, #79, #86, #89 and #92.

**Packages and permissions.** `expo-sharing` is new, for Android. It is native code, so it is in the iPhone build too, and sharing there has to be
tried again. No permission was added on iOS. Android got its name and lost permissions it never used.

**Saved check-ins.** How they are stored has not changed since build 2, so the update has nothing to convert. Reminders are kept in a new
shape: one set before has to go on at its time.

**The turn of the year** was tried in a browser, in English and Spanish: a check-in at 11:57 PM on December 31, midnight, then one in 2027.
The days, the week, the headings of the journal and Patterns were right, and the unit tests pass with the clock in 2027.

## In `main` since build 5

| Change | Pull request | Look at on the iPad |
| --- | --- | --- |
| The iPad has layouts of its own: the open check-in beside the list, a large month in the journal, Patterns on one page, and the wheel nearer its question | #94 | The list for the iPad below, with the open check-in beside the list |

## Accepting it on an iPhone

Install it over build 3, never after deleting the app: deleting takes the check-ins with it.

**If one of these fails, the build goes no further**

- [ ] Change the note of a saved check-in: Save comes up, and the change is there after closing and opening the app
- [ ] The same with its feelings, its time, who and where
- [ ] "Change words" opens the words of a broad word, and one can be added
- [ ] It opens over build 3, and every check-in is there with its words, note and time
- [ ] A new check-in is saved, and still there after the app was closed and opened
- [ ] A check-in half written is still there after the app was closed, and so is a change to a saved one
- [ ] Save a copy, then restore it: nothing is lost and nothing is there twice
- [ ] It asks for no permission until Speak or the reminder is used, and never for photos
- [ ] Nothing private is in a shared picture unless it was switched on
- [ ] The number under the safety message opens the phone. Do not place the call

**The reminder**

- [ ] One set in build 3 is still on after the update, and arrives once at its time
- [ ] A time two minutes from now arrives, every day and on a weekday of its own
- [ ] A day switched off stays quiet, and so does everything once the reminder is off
- [ ] It says nothing about what was felt

**Sharing**

- [ ] One check-in and several, in English and Spanish, with a long word such as Overwhelmed
- [ ] On light and dark paper, with and without the body. Its lines end at the right words
- [ ] The letters are Jost and Karla, and the painting is whole
- [ ] Notes, people, places and exact times are out until switched on, in the preview and in what arrives
- [ ] Send it with Messages and Mail, and save it to Files. Text works too
- [ ] Closing the sheet says nothing was shared

**The wheel and reading back**

- [ ] It follows the finger, coasts, stops on a word and can be caught, with a click for each word
- [ ] Each word on all three rings can be read and tapped, on the smallest phone at hand too
- [ ] The journal's calendar, another week, another month, a saved check-in and Edit
- [ ] Patterns: a day, a feeling and a place on the body each narrow the page. The feelings glide and the page scrolls smoothly

**For everyone**

- [ ] VoiceOver: pick a word by swiping up and down, save, and read it back. Each page says its name as it opens
- [ ] The largest text size: nothing is cut off, and Save can be reached
- [ ] Reduce Motion: no coasting, and pages change without moving
- [ ] Dark mode, and the phone turned sideways
- [ ] The icon in light, dark and tinted, and the opening screen
- [ ] Speaking a note, in English and Spanish

## Accepting it on an iPad

It decides whether the iPad stays in the first release. Use a real one. iOS lets the app turn and share the screen there, as `app.json` is set
up now, and nobody has seen it do so.

- [ ] Upright and on its side, both ways up. Turn it with a check-in open, and while a note is half written: nothing is lost
- [ ] Beside another app at a third, a half and two thirds, and back to the whole screen. In a window of its own, if that iPad has them
- [ ] The wheel: turning, catching, a family, and Save in sight in each of these
- [ ] The keyboard on the screen and one of its own. Save stays above it
- [ ] The share sheet opens where it was tapped, and sends a picture and a file
- [ ] The largest text size, dark mode, Spanish, and VoiceOver
- [ ] A reminder arrives

Run the same list again on the build after this one, which has the new layouts.

Write the device, its iOS version, the date and what failed under "Builds so far" in [ios-releases.md](ios-releases.md).

## After it

1. Nathan opens the website, and checks its pages and the email.
2. The link to the privacy policy goes into the app. It is in the next build, with the layouts for the iPad.
3. The pictures for the store are taken from that build on an iPhone and an iPad ([store-releases.md](store-releases.md)).
4. Nathan chooses that build for version 1.0.0 and sets the release to manual, so an approval does not put the app out by itself. He sends it in.
