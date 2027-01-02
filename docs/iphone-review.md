# The iPhone before the public release

A review of every screen on January 1, 2027, of the version in `main` (`3d7286e`), which on an iPhone is build 5. Four reviewers worked apart from each
other: design, use, engineering, and testing with accessibility.

**What it rests on.** The app in Chrome and in WebKit at four sizes, in light and dark, in English and Spanish, and the code of the app and of
React Native. Nobody held an iPhone. What only a phone can show is in [iphone-testing.md](iphone-testing.md).

**In short.** No way was found to lose, double or change a saved check-in. The look holds together and needs no redesign. Two defects had to go before
a public release, and both are corrected. What is left for the release is mostly not code.

## Stands in the way of a release

| What | State |
| --- | --- |
| With VoiceOver, a double tap on the wheel picked another word than the one just read | Corrected. To be heard on a phone |
| The field under "I'm not sure" stopped at 60 letters without a word, so the safety message missed the end of a long sentence | Corrected, tested in both languages |
| On a page that slides up, the keyboard may cover part of Save | Corrected from the code. To be seen on a phone |
| The safety message and its phrases, read by a professional ([safety-message.md](safety-message.md)) | Nathan |
| The Spanish, read by someone who grew up with it ([spanish-review.md](spanish-review.md)) | Nathan |
| The privacy policy on a website and linked in the app. It waits for the name | Nathan |
| Pictures for the store from a real iPhone and iPad | After the next build |
| Build 5 on a real iPhone ([iphone-testing.md](iphone-testing.md)) | Nathan |

## Corrected, each on a branch of its own

| Branch | What a person notices |
| --- | --- |
| `fix/long-sentences` | A long sentence is read to its end |
| `fix/iphone-sheets` | Save stays over the keyboard. A page slides away whole and does not turn white. Light or Dark also counts for the keyboard and the questions of iOS |
| `fix/iphone-senses` | VoiceOver picks the word it read, reaches all three rings, and says what was saved or failed. A hand stops a thrown wheel, picks nothing, and the wheel does not jump. Speak goes to the keyboard when the phone cannot do the language, and music goes on after it. A full note says that it is full |
| `fix/right-time` | Times follow the 24-hour switch. A check-in begun last night keeps last night's time |
| `fix/spanish-wording` | Spanish sentences around a feeling's name are right. The page for a note says what is missing when Save is off |
| `fix/iphone-details` | A day without a feeling shows in the year. Two sensations in a title have a comma between them. In large letters, titles and buttons at the top get a line of their own |

Together they pass the type check, lint, the unit tests and the browser tests. What only iOS does was checked in the code and with stand-ins, not on a phone.

## Recommended before the public release

1. **Search after the first word.** "I'm not sure" goes away once a word is picked. "Find another word" in its place would keep the lists and the search in reach
2. **What was typed under the safety message.** "Write what you notice" opens an empty note, and the sentence is gone. Offering "Put this in a note" keeps it. The
  professional should see this first
3. **A text to 988 in Spanish.** The line says to send AYUDA, and the button opens an empty message. It could have the word in it
4. **A damaged entry makes a whole backup unreadable.** Restoring could add the good ones and say how many it left out. Nothing is lost today: the file is refused
5. **A time zone that changes while the app is open.** iOS may go on showing the old one until the app is closed. To be tried on a phone first
6. **A refused microphone** could come with a button to the settings of iOS, as the reminder has
7. **Who** takes one name from the list, and a second tap replaces it. Names could add up
8. **Two in the morning is called morning,** with a moon beside it. "Night" would be a fourth part of the day
9. **The page to share, in the largest letters on a small phone,** leaves little room to scroll
10. **Tapping Journal again** could go back to the top

## Optional

- The time of the last copy in Settings
- A word that an edit was saved
- The dates in Filter look chosen when they are not
- On a narrow phone two lines from the body can cross
- A whole-day check-in can show on the day before after a very long flight. Mending it changes what is stored
- A restored check-in from the future stays at the top of the journal
- A tap on a check-in in Patterns could open it
- Headings in two places have a style of their own

## Choices about the look

Nothing here is decided or sent. They are together on `design/iphone-proposals`, and the pictures show now and proposed side by side.

| | Proposal | Advice |
| --- | --- | --- |
| 1 | In dark mode the painting is calmer. It is the brightest thing on the page now | Yes |
| 2 | While writing, the painting is smaller, so Speak, Who and Where stay clear of it. It loses its sun there | Yes, with the sun brought back in |
| 3 | One outline for everything that can be tapped, and a little clearer. There are three weights now, and the lightest is hard to see | Yes |
| 4 | A single feeling is larger than the title of a page, and three or more are smaller | Can wait |
| 5 | What was felt all over lies thinner on the body, so the places stand out and the skin does not turn blue | Yes |
| 6 | "When was this?" opens with the days in view, not as an empty page | Yes |

## What should stay

The wheel first, a check-in in two taps, private things left out of a share until they are switched on, restoring that only adds, counts and never scores, the empty
pages, the journal's rows, and Jost with Karla.
