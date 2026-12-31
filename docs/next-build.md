# The next TestFlight build

What is in `main` and not yet on a phone, and what to look at once it is. The last build Apple processed is 1.0.0 (2), made from
`3a5411c`. Add a line here with every change a person can see or hear. Nathan starts the build when he and Darleny are happy with the
demo ([ios-releases.md](ios-releases.md)).

## New since build 2

| Change | On the demo | Look at on the phone |
| --- | --- | --- |
| The three rings of the wheel line up, in place and in color. Sensations stand beside feelings people often name with them | Yes | Every word can be read and tapped. Turning stays smooth |
| Choosing on the wheel is quicker to follow | Yes | Haptics while it turns, and one family opened |
| The share page shows the picture as it goes out | Yes | See the next row |
| iPhone shares a check-in as a picture with its painting. Long periods start as text | No. Only an iPhone build has it | Everything under "Sharing a picture" |
| Patterns is one page. Each sensation has its own place on the body, and pages fade from one to the next | Yes | Scrolling stays smooth, and the fades stop with Reduce Motion |
| Check-ins listed in Patterns are there to read, and "See in Journal" leads to them | Yes | The way there and back |
| A number to call or text under the safety message, and a lock on the privacy picture | Yes | A tap on the number opens the phone. Do not place the call |
| The feelings in Patterns are on one line, with arrows and "All" | Yes | A month with many feelings: sliding with a finger, the arrows, and VoiceOver through all of them |
| The filters in Journal and Patterns wrap evenly and have room for a finger | Yes | A small phone, in Spanish |
| Nothing is cut off in very large text. Settings and the Patterns calendar fit. Every page over a page has a name | Yes | The largest text size in iOS Settings. VoiceOver says the name of a page as it opens |
| A saved check-in opens as a page to read: the day, your words, the body and the place, and its painting along the foot | Yes | The painting reaches the bottom edge. A long note scrolls smoothly to it |
| The page to add a note looks like a saved check-in, with the body and a painting | Yes | Writing with the keyboard open, a long note, and Save above the keyboard |
| One tab melts into the next. Edit, Share and the word search fade | In a browser. A phone melts its tabs too, but has its own page slide, and its buttons change at once | Whether taps and tabs feel as soft on a phone |
| The microphone is always there beside a note | Yes | It listens by itself where the phone can, in English and in Spanish |
| Small signs at the end of each check-in in the journal say what else was saved | Yes | The signs are clear in light and dark. VoiceOver still says the words |
| The app icon shows some green in its corner | No. Only a build has it | The home screen, light, dark and tinted |

Only for the demo, the checks and Slack, with nothing for the phone: pull requests #48 to #50, #52, #53 and #57.

## Sharing a picture

The drawing was compared with the web picture in a browser, and looked the same in place, line breaks and colors. The rest was only
tested in code. Nobody has seen it on an iPhone yet.

- [ ] One check-in and several, in English and in Spanish, with a long word such as Overwhelmed
- [ ] The letters are Jost and Karla, and the painting is whole
- [ ] Notes, people, places and exact times are out until switched on, in the preview and in what arrives
- [ ] Send it with Messages and Mail, and save it to Files
- [ ] iOS asks for no permission, and Save Image is not in the list
- [ ] Closing the sheet says nothing was shared
- [ ] The text choice still works

## Before the build

- [ ] A week or two on the demo, and both are happy with it
- [ ] The last "Web image" run on `main` passed
- [ ] A copy of the check-ins on the phone is saved from Settings
- [ ] The version number is still right in `app.json`
- [ ] Nathan starts it
