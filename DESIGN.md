---
name: Somatic Canvas
description: A private, one-thumb feelings wheel on warm paper, in a small painted world that follows the time of day.
colors:
  paper: "#fbfaf7"
  paper-surface: "#f3f0ea"
  paper-ground: "#ece7de"
  paper-leaf: "#fffefc"
  ink: "#1c1a18"
  ink-soft: "#5b5754"
  ink-faint: "#b9b4ad"
  hair: "rgba(28,26,24,0.10)"
  danger: "#a8382c"
  night-paper: "#17140f"
  night-surface: "#221e18"
  night-ink: "#f1ece4"
  night-ink-soft: "#b5aea4"
  night-ink-faint: "#5a544c"
  night-hair: "rgba(241,236,228,0.12)"
  night-danger: "#e6857a"
  wheel-joy: "oklch(87.5% 0.072 75)"
  wheel-connection: "oklch(87.5% 0.072 48)"
  wheel-anger: "oklch(87.5% 0.072 22)"
  wheel-surprise: "oklch(87.5% 0.072 350)"
  wheel-shame: "oklch(87.5% 0.072 322)"
  wheel-fear: "oklch(87.5% 0.072 295)"
  wheel-low: "oklch(87.5% 0.072 264)"
  wheel-sadness: "oklch(87.5% 0.072 232)"
  wheel-disgust: "oklch(87.5% 0.072 165)"
  wheel-calm: "oklch(87.5% 0.072 118)"
typography:
  display:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 400
    lineHeight: "40px"
    letterSpacing: "-0.2px"
  title:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 400
    lineHeight: "40px"
    letterSpacing: "-0.2px"
  headline:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: "27px"
  body:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: "25px"
  callout:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "23px"
  footnote:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "20px"
  caption:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
  tab-label:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: "16px"
  wheel-label-core:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 600
  wheel-label-nuance:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
  wheel-label-body:
    fontFamily: "Karla, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  cell: "10px"
  card: "14px"
  control: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  xxl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.callout}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.callout}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "40px"
  choice-pill:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "32px"
  choice-pill-selected:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 10px"
    height: "32px"
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    height: "48px"
  month-day-empty:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.cell}"
---

# Design System: Somatic Canvas

Values live in `src/theme/index.ts`. This page says how to use them.

## Overview

A sheet of warm paper with a wheel on it whose center sits on the bottom edge of the screen, in reach of
the thumb. The wheel is the ground of a small painted world: hills lie on its rim, and the sun or the moon
stands over them where it would be at that hour. The words above it are ink on paper.

The wheel behaves like a weighted dial. It follows the finger, coasts when thrown, comes to rest on a
word and can be caught. The rest of the interface moves little.

The person may be having a hard moment. A screen asks one thing at a time, nothing pulses for
attention, and nothing scores or grades.

It refuses a mood list, an emoji scale and a form. The dial is the interface, and the lists behind
"I'm not sure" are for when the dial is not enough.

## Colors

- **Ink**: text, the one filled button on a page, and the outline of whatever is chosen. It is the only
  emphasis.
- **Warm paper**: every ground. **Pressed paper**: chosen pills, days without check-ins, the box a note is read in, and a check-in with no feeling.
- **Soft ink**: second lines, times, counts. At least 4.5 to 1 on both papers.
- **Faint ink**: never words. **Hairline**: outlines and rules. **Brick**: errors only.
- **The wheel**: ten families, each with a hue. Hues run once around the circle, so neighbors blend.
  `feelingColor(id)` in `src/features/wheel/wheelColors.ts` is the only source.

Color comes from three places, and each says one kind of thing.

- **The wheel's spectrum** says which feeling. A wedge, a dot, a day's ring or circle, the marks on the body in Patterns, the sky of a
  check-in's painting, and faintly the section it stands in, in the journal and in Patterns. A check-in being changed fades from the same colors into the paper.
- **The outer ring goes on with it.** A sensation on the wheel has the hue of its place there, a step deeper than the
  feelings, so the three rings read as one dial. Away from the wheel a sensation has no color: its pill has no
  dot, and the body in Patterns is marked in the colors of the feelings it was saved with, or in none.
- **The hours** (`PLACES` in `src/ui/art/places.ts`) say what time it is: sunrise, day, dusk and night, each with its
  air, three hills and a light. They are for the land, the four small skies and the paintings, and never for a control.

**A label is ink or white,** whichever has more contrast against the color the eye sees.

## Typography

Jost sets titles and headings. Karla sets everything else, the note a person writes too. Jost has two weights, regular and semibold. Each weight is its
own file, so set weight through `ui.*` or `headingFace`, never `fontWeight`.

| Style | Use |
|---|---|
| Display, Title and Page 27/40 | The title of a tab, the question over the wheel, the title of a page over a page, the feeling's name on its note |
| Headline 18/27, semibold | A heading inside a page |
| Note 17/25 | What the person writes |
| Day 24/35, Excerpt 15/20 | The day of the month beside a check-in, and the first lines of its note |
| Body 17/25, Callout 16/23, Footnote 14/20 | Reading, buttons, small print |
| Slim 13/18 | Feelings in Patterns on a narrow phone |
| Tab label 11/16 | The three tabs |

**Sentence case everywhere,** in both languages. "Save check-in", "Not sure yet?".

**A line box holds the whole letter:** 1.445 times the size for Jost, 1.169 for Karla.
`__tests__/theme.test.ts` checks it. Text follows the system's size, so nothing around it has a fixed height.

Dates, times and counts use lining, tabular figures.

## Layout

- **Check in**: the wheel first. It takes the bottom of the screen, the land lies on its rim, and the words
  have the rest: the day, settings, the question, the last seven days, and the action. They are centered because
  the wheel is.
- **The demo mark**: on the demo only, the word "Demo" in soft ink, opposite settings on Check in and beside the other tools
  elsewhere. It opens a page that says where check-ins are kept and which build this is, with a way to refresh. The word becomes
  "New" in full ink when there is a newer demo. It is a word, not a badge, it never opens or refreshes by itself, and it takes no
  room from the wheel. The installed app has none.
- **Check in never scrolls** at ordinary text sizes, and nothing inside it does. The wheel's size and place depend
  only on the window and the size of the person's text, so picking a word never moves it. The words are measured
  before they are painted and give things up in a fixed order until they fit (`waysToFit` in
  `src/features/checkin/fit.ts`): air between lines, help, meanings that holding a word also shows, the question once
  it is answered, the height of the land, the week, and last the picked words past the first few, which wait
  behind "+3". Save and "Add a note" never go. Only with text far larger than usual does the page scroll, all of it as one.
- **Check in, with no height to spare** (a phone on its side, a page at 200 percent): the wheel stands
  beside the words. Save must never be under it.
- **Everything else** aligns left, in a column no wider than 620 points.
- **From 900 points wide**, the tabs stand on the left, the journal keeps its calendar beside the list,
  Patterns uses two columns, and pages over pages become a card in the middle.
- **On a tablet** (`tablet` in `src/ui/layout.ts`, upright from 820 points) two things stand side by side. The journal is a list as on a
  phone, with the check-in that is open beside it. While none is open, a large month stands there and says what a tap does, because
  nothing opens by itself. Patterns is one page: the month, the body, then when, where and who, and what was saved. Turning the
  tablet or dividing its screen keeps the open check-in and everything typed in it. In a narrow window, or with large text,
  it is laid out as on a phone.
- Spacing is 4, 8, 12, 16, 24, 32.

**The thumb chooses, the eye confirms.** Words are picked at the bottom and read at the top. The save
button appears between them and never covers a word.

## Elevation and depth

Flat. No shadows, no blur. Depth comes from the wheel's rings, from the paper glow over its hub, and
from pressed paper. In the land it comes from paler air behind darker hills. A page over a page on a wide window dims what is behind it.

## Shapes

Anything tapped to act or choose is a full pill. Days are circles, and the days of the journal's week are tiles with corners of 14. The note's box has corners of 20, previews 10.
Marks for color are 10 point dots. Icons are drawn in `src/ui/Icons.tsx` with one stroke of 1.6 and round ends.

## Components

**Buttons** (`PillButton`). One filled button on a page. The rest are outlined. 40 points tall with a
target of 48.

**Pills** (`ChoicePill`, `PickPill`). A choice, or something chosen. Chosen means an ink outline on
pressed paper. A word picked on the wheel has its color dot and a cross that takes it back.

**Search field** (`SearchField`) and **toggle** (`SegmentToggle`): outlined pills. On a phone the journal's filter and
calendar share one pill beside the search.

**Pages over pages** (`Sheet`). Slide up on a phone, and melt in over the page in a browser. The way out is top left and says what it does:
Close when nothing is lost, Back when there is somewhere to go back to. The main action stays in reach
in a footer.

**Lens** (`Lens`). Over the wheel: the word under the marker and what it means, with a button to
choose it. It is how the wheel is read without tilting your head. What is picked already stands above it and does not
move, and the button says "Add this". That button is the filled one while a word is being read: a filled Save under a word
that is not picked looks as if it saves that word. Over a word that is picked it says "Remove this".

**Finder** (`WordFinder`). Search, feelings and the body, as plain rows. A meaning leads and the word
follows, because the person may not have the word yet. People type sentences into it, so search skips the words
that say nothing. It never chooses. What is typed goes into a note only through the button that says so.

**The land** (`World`). Hills on the rim, a tree or two, a few birds, and the light. It is drawn tall, low, as its
nearest hills, or as air alone, as the words need. It fades from one hour to the next. Nothing in it can be tapped and
screen readers skip it.

**The day** (`DayArc`). Morning, afternoon, evening and all day as four small skies on the light's path over the wheel. The
one that was chosen has a ring of softened ink and a stronger name. Parts of today still to come are faint and
cannot be chosen. Nobody has to choose one: it starts as now.

**The week** (`WeekRow`). The last seven days as hollow rings in the colors recorded, in the wheel's order. A day
without a check-in is a thin line like any other, never a gap to fill. A tap opens that day in the journal.

**Journal row** (`EntryRow`). One check-in is one section. On the left, behind a thin line
in the first feeling's color, stand the weekday, the number and the time. Then the feelings with their dots, up to two
lines of the note, all in ink. At the other end, behind a line in the last feeling's color, small signs for the body, people and place stand
one over the other, always in that order and only for what was saved (`BodyIcon`, `PersonIcon`, `PlaceIcon`). Without any, the line and its room stay, so every note is as wide as the next.
Their words are on the check-in's own page, and a screen reader says them here too. Zoomed in, the signs follow the time. The painting stops at the line. The section is faint in the colors of all its feelings
(`faintColor`). With no feeling it is pressed paper. Its painting rises from the bottom right corner and fades into
that color, with no frame. It takes no room from the words, so they may stand over it. Check-ins of one day stand closer
together than days do. A month before this one has its name above it.

**A check-in's painting** (`EntryPainting`). Its feelings are the sky, in rings around the light. Its hour is the light and
the land. The lie of the hills comes from its own id, so it is always the same picture. It is drawn from what is
saved and kept nowhere, and it says nothing the words beside it do not. On the check-in's own page it stays along the bottom, and
on a shared picture it is a dome in full color. In the journal the same place is quiet: every color in it is brought to where ink reads over it at 4.5:1 or better
(`underInk`), in light and in dark, and `__tests__/EntryPainting.test.tsx` measures that. Never make it stronger past that test.

**A shared check-in** (`layoutCard`). A square of paper with the painting, then the names, the body and the day under it
in the middle. A note is read from the left and makes the card taller. It starts on light paper, and the person may pick dark. A PDF
is always light, because it is printed. The body can stand on the card with a line to each word, as on the check-in's page, and then
takes the place of the list of sensations. It starts switched off. The page that shares it starts with the picture, and what goes on it is a row of pills under it.

**The reminder in Settings** (`ReminderBlock`). Off, every day or day by day. A time is a small bubble with its sky, and a tap opens under it the
clock of the check-in page (`TimeColumns`), one at a time. Day by day is seven rows, each with a check and its time. A day left out is soft and has none.

**Pictures** (`Picture`). Quiet windows from the picture library (`docs/design/pictures`), for a page with nothing on it: an empty
journal, empty Patterns, a search or a filter that found nothing. One more, a closed lock at night, stands in the middle over the privacy words in Settings. In Patterns, small ones stand over
the time of day, the place and the people a feeling came with most (`Often`), each with its word under it. `around.ts` finds the one that fits what was written, and a
place or person it does not know gets a plain one. The library holds 49. Only the ones on a page are part of the app
(`npm run pictures`). A picture never replaces a word, and screen readers skip it.

**A check-in to read** (`EntryPage`). A page of a sketchbook, in the order of the page it was written on: the day and the time, then the feelings large,
each after a dot in its color, then the note at 19 points on the plain paper. Under it the body stands with a line to each word, as in Patterns, then who
and where, with the same small signs as everywhere else. The day, the time and the names keep the shape they had when they were chosen, filled and without an outline, because they do not open.
One pill for each feeling leads to all the times it was felt. What was not saved leaves no gap and no message.
The painting stays along the bottom of the page (`EntryFoot`), in sight from the moment the page opens and at most a bit under a quarter of the screen. What
scrolls passes under its sky, fades there and is gone before the land, and the last words come to rest above it. It gives its room away while a phone's keyboard is up, and on a phone turned
sideways. Nothing on the page changes by a touch. Edit keeps the page as it is and opens its parts: the day and the time, a cross after each
feeling, "Change words", a box around the note, and every name to choose from. The body and the painting stay, and follow what is changed.

**A note on a new check-in** (`NoteSheet`). The same page before it is saved: the day and the time as pills that open, the feelings with their dots,
a clear box for what happened, the body, then who and where. The painting along its foot is of the hour that is chosen. Once saved, the check-in gets a land of its own.

**The journal's week** (`WeekStrip`). Behind the calendar button: one week of days, with the list under it. A day with check-ins stands on pressed paper.
It has no colors, because the list under it does. The name of the month opens the other months, the oldest first.

**Patterns** (`PatternsScreen`). One page that shows when, where in the body, and with whom a feeling comes. From the top:

- **The month** (`Days`). A day is a circle in the colors of what was felt, in the order it was saved. The color shows what was
  recorded and not how much. "All time" shows every month small, side by side.
- **The feelings** of the month (`FeelingsRow`), the most frequent first, on one line under it, three at a time, so the body stays where it is however
  many there are. A long name stands with short ones. An arrow on each side, as beside the month, or a finger glides sideways to the next ones, and an arrow with
  nothing more that way is faint. "All", at the end of the line, fades the calendar into every one of them (`Bubbles`), in the same place and as tall, and "Calendar", where "All" was, or a picked feeling
  brings it back. When they all fit there is neither. No name is cut, and each has 44 points for a finger.
- **The section** (`Section`). The name of what is open, and the body (`ui/art/Body.tsx`) with a thin line from each place to what was felt there
  (`BodyWords`). Each word points at the part it names: the brow, the eyes, the jaw, the throat, the shoulders, the breath high in the chest, the chest, the stomach, and low on the
  arms for the hands, which the drawing ends above. What was felt all over colors all of the body, thinly, so a mark still shows on it. No color goes past its outline. On a day the feelings are named once, under the body words and not beside
  each: they were saved together, and which came with which is not known. The head keeps its place whatever is picked: only the paint and the words change, and beside more words the body stays as large and fades out at the waist. It stands on the same faint color and painting as a check-in in the journal.
- **When, where and who with** (`Often`), once a feeling has come up a few times, and then **the check-ins** (`Moments`) with thin lines between them.
  They are there to read and do not open, because the page already shows what is in them. "See in Journal" under them leads to the same ones.

A tap on a day, a feeling or a place on the body narrows the page and never leaves it or what is open. The same tap, or "Whole month", goes back. Counts
say out of how many. It says what was saved together and never why.

**Leads to more check-ins.** A small pill on a saved check-in that says how many there are, such as "All 23 times you felt drained".
It opens the journal narrowed to those check-ins, with the way back beside the count. Offered only when there is
more than one, and never opened by itself.

**Changed in two places** (`Conflicts`). Each field with both values in full, one above the other, and pills to keep
one. No colors for right and wrong: neither is.

**Time mark** (`TimeMark`). Small painted skies beside a time of day: sunrise, sun, dusk, moon, and a half and half for all
day. Decoration only.

**From one thing to the next** (`Melt`, `Fade`, `Swap`, `Glide`, `Unfold`). Everything melts, for 440 ms and as gently at the end as at the start (`MELT` in
`src/ui/ease.ts`): one tab into the next with the bar of tabs, a page over a page as it opens and closes, reading a check-in into changing it, the words over
the wheel, a month, a day, a list. What was there stays where it stood and goes as the next thing comes, so the screen is never empty, nothing slides, and what is
on both does not seem to change. Heights go from one to the other in the same time and take what is below along. In a browser a control's ground and outline
change over a fifth of a second. All of it can be interrupted, and with Reduce Motion it lands at once. A phone slides a page over a page its own way.
The journal's calendar slides down from under the search and takes the check-ins along, and goes back up the same way. What is on both sides of it is one
picture that moves, never two that fade through each other at different heights.

In a browser the app never draws these frames itself, or they stutter while a page is being put together. The `.web.tsx` files hand each move to the
browser, and it begins once what is coming has been drawn. A change that redraws the journal's list goes through `blend`, which fades a picture of the old list into the new one.

## The wheel

Three rings: families by the hub, feelings around them, and the body at the rim.

- The whole wheel shows three familiar feelings for each family. Tapping a family opens it: all of its
  feelings spread across the top, and "Just Joy" keeps the broad word.
- A small marker at the top shows which feeling the lens is reading.
- The three rings line up. An edge between two families runs from the hub to the rim, also while a family is open. Each
  sensation stands beside a family that people often name with it (`BESIDE` in `suggestions.ts`). That is a place to find it:
  picking one picks no feeling, and the wider line of paper under the ring still says that it is another kind of word.
- A picked wedge keeps its full color and the others step back.
- Labels belong to their wedge and never turn or flip. Family names follow the arc. The others read
  outward from the hub. `wheelLabels.ts` fits them from measured letter widths, no smaller than 10 points, or 9 on
  the smallest phones.
- On a wheel drawn under 0.6 of its full size, the hub is wider and the feelings ring deeper (`ringsAt`), so the
  longest words still fit. The rim stays where it is.

**Motion.** A drag follows the finger exactly. A throw coasts and settles on a word. A tap moves the
whole wheel on one critically damped spring (`SETTLE`), so nothing passes its target and comes back.
With a family open, the wheel stretches against a band and returns. Any touch stops it. With Reduce
Motion, everything arrives at once.

**Holding** a finger still for 380 ms says what a word means and picks nothing.

**With a screen reader** it is one adjustable control that reads a word with its meaning. **With a
keyboard**, left and right move between words, up and down change ring, Enter chooses, Escape goes back.

## Icons and the opening screen

The app icon is the inner two rings of the wheel, off center, on paper, with a little green in the corner. `scripts/make-icons.mjs` draws every
version from that one drawing. Dark keeps the colors and drops the paper. Tinted and themed keep only the shape
and its lightness, because the phone brings the color. None is redrawn by hand, and none gets a glow or a gradient
of its own. The opening screen is the half wheel on the paper the app opens on, light or dark.
See `docs/native-builds.md`.

## Do and don't

Do:
- Use the words "check-in", "feeling", "body sensation", "note".
- Say "Saved" only when storage has confirmed it, and say where.
- Show how many check-ins a count is out of.
- Give every target 48 points on Android and at least 44 elsewhere.

Don't:
- Add labels over headings, badges, cards in cards, gradients on controls, shadows, glass or emoji.
- Use the spectrum on a control, or the colors of the land on anything but the land and the skies.
- Give a sensation a color away from the wheel.
- Call a feeling good or bad, or suggest why someone felt it.
- Choose a word for anyone.
- Open anything the person did not ask for.
