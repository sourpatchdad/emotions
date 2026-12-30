---
name: Feelings Wheel
description: A private, one-thumb feelings wheel on warm paper, where the only color is the feeling itself.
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
    fontSize: "32px"
    fontWeight: 400
    lineHeight: "47px"
    letterSpacing: "-0.3px"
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

# Design System: Feelings Wheel

Values live in `src/theme/index.ts`. This page says how to use them.

## Overview

A sheet of warm paper with one painted object on it: a wheel whose center sits on the bottom edge of
the screen, in reach of the thumb. Everything above it is ink on paper. The wheel is where color lives,
and color always means a feeling.

The wheel behaves like a weighted dial. It follows the finger, coasts when thrown, comes to rest on a
word and can be caught. The rest of the interface moves little.

The person may be having a hard moment. A screen asks one thing at a time, nothing pulses for
attention, and nothing scores or grades.

It refuses a mood list, an emoji scale and a form. The dial is the interface, and the lists behind
"I'm not sure" are for when the dial is not enough.

## Colors

- **Ink**: text, the one filled button on a page, and the outline of whatever is chosen. It is the only
  emphasis.
- **Warm paper**: every ground. **Pressed paper**: chosen pills and days without check-ins.
- **Soft ink**: second lines, times, counts. At least 4.5 to 1 on both papers.
- **Faint ink**: never words. **Hairline**: outlines and rules. **Brick**: errors only.
- **The wheel**: ten families, each with a hue. Hues run once around the circle, so neighbors blend.
  `feelingColor(id)` in `src/features/wheel/wheelColors.ts` is the only source.

**Color means a feeling.** A wedge, a dot, a day in the calendar, a bar in Patterns, a section of the journal. The body ring and
the bars for sensations, people and times are toned from ink and paper, because none of them belongs to
a feeling. The page of a check-in fades from its feelings' colors into the paper.

**A label is ink or white,** whichever has more contrast against the color the eye sees.

## Typography

Jost sets titles, headings and the note a person writes. Karla sets everything else. Each weight is its
own file, so set weight through `ui.*` or `headingFace`, never `fontWeight`.

| Style | Use |
|---|---|
| Display 32/47 | The title of a tab |
| Title 27/40 | The question over the wheel, the title of a page over a page |
| Page 36/53, light | The feeling's name on its note |
| Headline 18/27, semibold | A heading inside a page |
| Note 21/31, light | What the person writes |
| Body 17/25, Callout 16/23, Footnote 14/20 | Reading, buttons, small print |
| Tab label 11/16 | The three tabs |

**Sentence case everywhere,** in both languages. "Save check-in", "Not sure yet?".

**A line box holds the whole letter:** 1.445 times the size for Jost, 1.169 for Karla.
`__tests__/theme.test.ts` checks it. Text follows the system's size, so nothing around it has a fixed height.

Dates, times and counts use lining, tabular figures.

## Layout

- **Check in**: the wheel first. It takes the bottom of the screen and what is left sets the rest: the
  time and settings along the top, the question, one line of help, and the action. That panel is
  centered because the wheel is.
- **Check in, with no height to spare** (a phone on its side, a page at 200 percent): the wheel stands
  beside the words. Save must never be under it.
- **Everything else** aligns left, in a column no wider than 620 points.
- **From 900 points wide**, the tabs stand on the left, the journal keeps its calendar beside the list,
  Patterns uses two columns, and pages over pages become a card in the middle.
- Spacing is 4, 8, 12, 16, 24, 32.

**The thumb chooses, the eye confirms.** Words are picked at the bottom and read at the top. The save
button appears between them and never covers a word.

## Elevation and depth

Flat. No shadows, no blur. Depth comes from the wheel's rings, from the paper glow over its hub, and
from pressed paper. A page over a page on a wide window dims what is behind it.

## Shapes

Anything tapped to act or choose is a full pill. The note's box has corners of 20, days and previews 10.
Marks for color are 10 point dots. Icons are drawn in `src/ui/Icons.tsx` with one stroke of 1.6 and round ends.

## Components

**Buttons** (`PillButton`). One filled button on a page. The rest are outlined. 40 points tall with a
target of 48.

**Pills** (`ChoicePill`, `PickPill`). A choice, or something chosen. Chosen means an ink outline on
pressed paper. A word picked on the wheel has its color dot and a cross that takes it back.

**Search field** (`SearchField`) and **toggle** (`SegmentToggle`): outlined pills. On a phone the journal's filter and
calendar share one pill beside the search.

**Pages over pages** (`Sheet`). Slide up on a phone. The way out is top left and says what it does:
Close when nothing is lost, Back when there is somewhere to go back to. The main action stays in reach
in a footer.

**Lens** (`Lens`). Over the wheel: the word under the marker and what it means, with a button to
choose it. It is how the wheel is read without tilting your head.

**Finder** (`WordFinder`). Search, feelings and the body, as plain rows. A meaning leads and the word
follows, because the person may not have the word yet. People type sentences into it, so search skips the words
that say nothing. It never chooses. What is typed goes into a note only through the button that says so.

**Journal row** (`EntryRow`). Feelings with their dots, the time, sensations, the note, people and
place, in a section of its own on the journal's deeper ground. The weekday and the number stand on the left behind a
thin line in the first feeling's color, and the section is faint in the colors of all of them (`faintColor`). With no feeling it is plain
paper. The number is Jost 24/35. A month before this one has its name above it.

**Calendar** (`MonthCalendar`). A day shows flat bands in the colors recorded that day, in the wheel's
order. A day with only a note or a sensation has an ink dot. The color shows what was recorded and not
how much.

**Patterns** (`PatternSection`). A word, a count and a bar. The heading says how many check-ins the
count is out of, and a full bar would be all of them. Every row opens the check-ins behind it, and
its chevron says so.

**Leads to more check-ins.** A small pill with a count, on a saved check-in, or a row with a chevron, in Patterns.
Both open the journal narrowed to those check-ins, with the way back beside the count. Offered only when there is
more than one, and never opened by itself.

**Changed in two places** (`Conflicts`). Each field with both values in full, one above the other, and pills to keep
one. No colors for right and wrong: neither is.

**Time mark** (`TimeMark`). Four small painted skies beside a time of day. Decoration only.

## The wheel

Three rings: families by the hub, feelings around them, and the body at the rim.

- The whole wheel shows three familiar feelings for each family. Tapping a family opens it: all of its
  feelings spread across the top, and "Just Joy" keeps the broad word.
- A small marker at the top shows which word the lens is reading.
- A picked wedge keeps its full color and the others step back.
- Labels belong to their wedge and never turn or flip. Family names follow the arc. The others read
  outward from the hub. `wheelLabels.ts` fits them from measured letter widths, no smaller than 10 points.

**Motion.** A drag follows the finger exactly. A throw coasts and settles on a word. A tap moves the
whole wheel on one critically damped spring (`SETTLE`), so nothing passes its target and comes back.
With a family open, the wheel stretches against a band and returns. Any touch stops it. With Reduce
Motion, everything arrives at once.

**Holding** a finger still for 380 ms says what a word means and picks nothing.

**With a screen reader** it is one adjustable control that reads a word with its meaning. **With a
keyboard**, left and right move between words, up and down change ring, Enter chooses, Escape goes back.

## Do and don't

Do:
- Use the words "check-in", "feeling", "body sensation", "note".
- Say "Saved" only when storage has confirmed it, and say where.
- Show how many check-ins a count is out of.
- Give every target 48 points on Android and at least 44 elsewhere.

Don't:
- Add labels over headings, badges, cards in cards, gradients on controls, shadows, glass or emoji.
- Use color for anything but a feeling.
- Call a feeling good or bad, or suggest why someone felt it.
- Choose a word for anyone.
- Open anything the person did not ask for.
