# What the phone builds bring

What build 5 has and what to look at in it, and what is in `main` for the build after it. Add a line here with every change a person can see or hear.
Nathan starts the build when he and Darleny are happy with the demo ([ios-releases.md](ios-releases.md)).

## Where things stand

| Build | From | What it is |
| --- | --- | --- |
| 3 | `a92b630`, December 31, 2026 | With the outside testers. **Not for the public.** Save does not come up when a person changes a check-in they saved before |
| 5 | `c7dbec4`, December 31, 2026 | Processed by Apple, and open to internal testers. It has everything below |
| 6 | Later, when Nathan says so | The first that can go public. It adds the layouts for the iPad and a link to the privacy policy |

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

For the checks, the demo, the documents and the store pages, with nothing for the phone: #74, #75, #76, #79, #82, #86, #89 and #92.

**Packages and permissions.** `expo-sharing` is new, for Android. It is native code, so it is in the iPhone build too, and sharing there has to be
tried again. No permission was added on iOS. Android got its name and lost permissions it never used (#78).

**Saved check-ins.** How they are stored has not changed since build 2, so the update has nothing to convert. Reminders are kept in a new
shape: one set before has to go on at its time.

**The turn of the year** was tried in a browser, in English and Spanish: a check-in at 11:57 PM on December 31, midnight, then one in 2027.
The days, the week, the headings of the journal and Patterns were right, and the unit tests pass with the clock in 2027.

## From build 5 to build 6

What `main` has beyond `c7dbec4`. On the iPad it is how a page is laid out. On the iPhone it is
what was wrong in build 5. On both it is the language of two questions. No package changed, no permission was added, and nothing about how check-ins are saved.

| On an iPad | Before | Now |
| --- | --- | --- |
| Journal | A list in the middle with an empty side | The list, and a large month beside it. A tap on a day shows what was saved on it |
| An open check-in | A small page over a darkened journal | Beside the list, with its painting along the foot. It stays open while another tab is in front |
| Another check-in, while one has changes | Could not happen | The app asks about the changes first |
| Turning the iPad, or sharing its screen | The page was made again | The open check-in, and words half written, stay |
| Patterns | The month and the body, and an empty half | The same, larger, with when, where and who, and what was saved that month in two columns |
| Share, also of one check-in | One long page | The picture on one side and the choices on the other |
| Check in, held upright | The question far above the wheel | A larger question, nearer the wheel |

All of it is #94. An iPad mini held upright, a narrow window beside another app, and large text keep the layout of a phone.

**In Spanish** an iPhone or iPad now gives the reason for the microphone and for speech in Spanish. Until build 5 it asks in English. This is a build
setting (`locales` in `app.json`), so no browser can show it. Apple may also begin to offer a language of its own for the app in the Settings of the phone.

**On an iPhone** the faults listed at the top of [iphone-testing.md](iphone-testing.md) are corrected (#99 to #102 and #105 to #108). [build-six.md](build-six.md) has
everything in one place: what is in the build, what may go wrong and what only a phone can show.

**Still to come before build 6**

- The link to the privacy policy in Settings, once the website is open. Without it build 6 cannot go public
- Whatever fails in build 5 on a real iPhone
- What someone who speaks Spanish changes, and the safety message if a professional changes it

**Not in the app:** #93, #95 and #96 are for the store pages, the website and these documents.

## Accepting build 5 on an iPhone

The short way through, in an hour, is [iphone-testing.md](iphone-testing.md). It also says what is known to be wrong in build 5.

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
- [ ] A time two minutes from now arrives once you leave the app, set for every day and for one weekday. While the app is open, the phone only adds it to its list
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
- [ ] Dark mode. With the phone turned sideways the app stays upright
- [ ] The icon in light, dark and tinted, and the opening screen
- [ ] Speaking a note, in English and Spanish

## Accepting build 5 on an iPad

It decides whether the iPad stays in the first release. Use a real one. iOS lets the app turn and share the screen there, as `app.json` is set
up now, and nobody has seen it do so.

- [ ] Upright and on its side, both ways up. Turn it with a check-in open, and while a note is half written: nothing is lost
- [ ] Beside another app at a third, a half and two thirds, and back to the whole screen. In a window of its own, if that iPad has them
- [ ] The wheel: turning, catching, a family, and Save in sight in each of these
- [ ] The keyboard on the screen and one of its own. Save stays above it
- [ ] The share sheet opens, stays on the screen, and sends a picture and a file
- [ ] The largest text size, dark mode, Spanish, and VoiceOver
- [ ] A reminder arrives

### And on build 6, with the new layouts

- [ ] Open a check-in, turn the iPad with a note half written, and divide the screen to its narrowest: every word is still there
- [ ] Change one, then tap another in the list: the app asks first, and each answer does what it says
- [ ] With one open, go to Patterns and back: it is still open, and nothing invisible is in the way of a tap
- [ ] Share from the open check-in, close it, close the check-in, and go on: everything can still be tapped
- [ ] On a device in Spanish that never answered it, the microphone beside a note asks in Spanish. A device that answered before does not ask again
- [ ] If the Settings of the device offer a language for the app, the app follows it
- [ ] VoiceOver reads the list and the open check-in as two places, and finds Close
- [ ] The month in Journal and in Patterns, at the largest text size too

Write the device, its iOS version, the date and what failed under "Builds so far" in [ios-releases.md](ios-releases.md).

## After it

1. Nathan opens the website, and checks its pages and the email.
2. The link to the privacy policy goes into the app. It is in the next build, with the layouts for the iPad.
3. Both lists above, for the iPhone and for the iPad, are gone through on that build.
4. The pictures for the store are taken from that build on an iPhone and an iPad ([store-releases.md](store-releases.md)).
5. Nathan chooses that build for version 1.0.0 and sets the release to manual, so an approval does not put the app out by itself. He sends it in.
