# The next TestFlight build

What is in `main` and not yet on a phone, and what to look at once it is. Add a line here with every change a person can see or hear. Nathan starts the build when he and Darleny are happy with the
demo ([ios-releases.md](ios-releases.md)).

## What TestFlight has

Nathan made a build around noon on December 31, 2026, with the name Somatic Canvas. It is build 3, from `a92b630`.
Everything below that says "Yes" under "On the demo" was in `main` before then, except the last changes to the icons. These
came after it and wait for the next one:

- **Save when a saved check-in is changed.** In the build of December 31 the bar with Save never came up on a phone. Neither did anything else that
  unfolds from nothing: the words of a family under "Change words", the calendar of the journal, "Show all" in Patterns. It is the reason to make the next build soon
- Picked words that stay put, and every word of a saved check-in by name
- The first line over the wheel, and the line after a second word
- Feelings that glide in Patterns, the hands on the body, and the icons with a whole outline

The rest of this page was written for that build. What it asks to look at is still worth doing on it.

## The candidate

The frozen commit is named in the release report Nathan gets, because a page cannot name the commit it is in. Later changes to
`main` do not reach it. The next build is 1.0.0 (3). What testers read is in `store/apple/testflight` ([store-releases.md](store-releases.md)), and the text for the build after it is ready there as build 4.

How check-ins are stored has not changed since build 2, so the update has nothing to convert. No package and no permission was added.

## New since build 2

| Change | On the demo | Look at on the phone |
| --- | --- | --- |
| The app is called Somatic Canvas. What it saves keeps its old name inside, so every version finds it | Yes | The name under the icon may be shortened. The app still opens on the check-ins of build 2 |
| The journal's calendar is one week over its check-ins | Yes | Tap the name of the month to go to another |
| The three rings of the wheel line up, in place and in color. Sensations stand beside feelings people often name with them | Yes | Every word can be read and tapped. Turning stays smooth |
| Picked words stay put while another is held and let go. All the words of a saved check-in are named | Once merged | Pick three, open a family, and hold words in it. Then save with many words picked |
| Choosing on the wheel is quicker to follow | Yes | Haptics while it turns, and one family opened |
| The share page shows the picture as it goes out | Yes | See the next row |
| iPhone shares a check-in as a picture with its painting. Long periods start as text | No. Only an iPhone build has it | Everything under "Sharing a picture" |
| A shared picture can be light or dark, and one check-in can show the body | Once merged | "Body drawing" and "Dark", together and apart. The body fades into the paper at its foot |
| Spanish dates have the day before the month | Once merged | In Spanish: a saved check-in, the journal, and a shared picture |
| Patterns is one page. Each sensation has its own place on the body, and pages fade from one to the next | Yes | Scrolling stays smooth, and the fades stop with Reduce Motion |
| Check-ins listed in Patterns are there to read, and "See in Journal" leads to them | Yes | The way there and back |
| A number to call or text under the safety message | Yes | A tap on the number opens the phone. Do not place the call |
| The picture over the privacy words in Settings is a closed lock | Once merged | It is clear in light and dark |
| The feelings in Patterns are on one line, with arrows and "All" | Yes | A month with many feelings: sliding with a finger, the arrows, and VoiceOver through all of them |
| The reminder has any time, the same every day or its own for each day of the week | No. Only a phone has reminders | A reminder set in the build before is still there after the update, at its time. A time two minutes from now arrives, on a weekday of its own too. A day switched off stays quiet |
| The filters in Journal and Patterns wrap evenly and have room for a finger | Yes | A small phone, in Spanish |
| Nothing is cut off in very large text. Settings and the Patterns calendar fit. Every page over a page has a name | Yes | The largest text size in iOS Settings. VoiceOver says the name of a page as it opens |
| A saved check-in opens as a page to read: the day, your words, the body and the place, and its painting along the foot | Yes | The painting reaches the bottom edge. A long note scrolls smoothly to it |
| The page to add a note looks like a saved check-in, with the body and a painting | Yes | Writing with the keyboard open, a long note, and Save above the keyboard |
| One tab melts into the next. Edit, Share and the word search fade | In a browser. A phone melts its tabs too, but has its own page slide, and its buttons change at once | Whether taps and tabs feel as soft on a phone |
| The microphone is always there beside a note | Yes | It listens by itself where the phone can, in English and in Spanish |
| Small signs at the end of each check-in in the journal say what else was saved | Yes | The signs are clear in light and dark. VoiceOver still says the words |
| Pages, tabs and folds open and close softly | Yes | Going quickly between tabs never leaves an empty page. With Reduce Motion everything changes at once |
| All day stays on when the hour was still turning, and a closing Save button takes no more taps | Yes | Flick the hour, then tap All day at once |
| The first line over the wheel says that more than one word can be tapped | Once merged | The line is read in full, in English and in Spanish |
| After a second word, a line says that more can be added, from any color | Once merged | It shows after two words and leaves after the third. The wheel does not move |
| The app icon shows some green in its corner | No. Only a build has it | The home screen, light, dark and tinted |

Only for the demo, the checks and Slack, with nothing for the phone: pull requests #42, #43, #45, #47 to #50, #52, #53, #55, #57 to #59 and #61.

## Sharing a picture

The drawing was compared with the web picture in a browser, and looked the same in place, line breaks and colors. The rest was only
tested in code. Nobody has seen it on an iPhone yet.

- [ ] One check-in and several, in English and in Spanish, with a long word such as Overwhelmed
- [ ] On dark paper, and with the body: its lines end at the right words
- [ ] The letters are Jost and Karla, and the painting is whole
- [ ] Notes, people, places and exact times are out until switched on, in the preview and in what arrives
- [ ] Send it with Messages and Mail, and save it to Files
- [ ] iOS asks for no permission, and Save Image is not in the list
- [ ] Closing the sheet says nothing was shared
- [ ] The text choice still works

## Before the build

- [ ] A week or two on the demo, and both are happy with it
- [ ] The last "Web image" run on `main` passed
- [ ] Nothing that changes the app reached `main` after the candidate above, or its table was done again
- [ ] The Spanish of the new pages was read by someone who speaks it ([spanish-review.md](spanish-review.md))
- [ ] The version number is still right in `app.json`
- [ ] A copy of the check-ins on the phone is saved from Settings
- [ ] Nathan starts it

## Accepting it on an iPhone

Install it over build 2, never after deleting the app: deleting takes the check-ins with it.

**If one of these fails, the build goes no further**

- [ ] Change the note of a saved check-in: Save comes up, and the change is there after
- [ ] "Change words" opens the words of a broad word, and one can be added
- [ ] It opens over build 2, and every check-in is there with its words, note and time
- [ ] A new check-in is saved, and still there after the app was closed and opened
- [ ] A check-in half written is still there after the app was closed, and so is a change to a saved one
- [ ] Save a copy, then restore it: nothing is lost and nothing is there twice
- [ ] It asks for no permission until Speak or the daily reminder is used, and never for photos
- [ ] Nothing private is in a shared picture unless it was switched on
- [ ] The number under the safety message opens the phone. Do not place the call

**The wheel**

- [ ] It follows the finger, coasts, stops on a word and can be caught, with a click for each word
- [ ] Each word on all three rings can be read and tapped, on the smallest phone at hand too
- [ ] A family opens and closes in one calm motion

**Sharing**

- [ ] Everything under "Sharing a picture" above

**Reading back**

- [ ] The journal's week, another month, a saved check-in, and Edit
- [ ] Patterns: a day, a feeling and a place on the body each narrow the page. Scrolling stays smooth
- [ ] The filters, in Spanish too

**For everyone**

- [ ] VoiceOver: pick a word on the wheel by swiping up and down, save, and read it back in the journal. Each page says its name as it opens
- [ ] The largest text size: nothing is cut off, and Save can be reached
- [ ] Reduce Motion: no coasting, and pages change without moving
- [ ] Dark mode, and the phone turned sideways
- [ ] The icon on the home screen in light, dark and tinted, and the opening screen
- [ ] Speaking a note, and the reminder, every day and day by day

Write the phone, its iOS version, the date and what failed under "Builds so far" in [ios-releases.md](ios-releases.md).
