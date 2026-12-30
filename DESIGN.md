---
name: Feelings Wheel
description: A private, one-thumb feelings wheel on warm paper, where the only color is the feeling itself.
colors:
  paper: "#fbfaf7"
  paper-surface: "#f3f0ea"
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
  wheel-anger: "oklch(87.5% 0.072 25)"
  wheel-surprise: "oklch(87.5% 0.072 350)"
  wheel-fear: "oklch(87.5% 0.072 295)"
  wheel-sadness: "oklch(87.5% 0.072 235)"
  wheel-disgust: "oklch(87.5% 0.072 155)"
typography:
  display:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "32px"
    fontWeight: 400
    lineHeight: "47px"
    letterSpacing: "-0.3px"
  prompt:
    fontFamily: "Jost, system-ui, sans-serif"
    fontSize: "28px"
    fontWeight: 400
    lineHeight: "41px"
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
    padding: "0 24px"
    height: "48px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.callout}"
    rounded: "{rounded.control}"
    padding: "0 24px"
    height: "48px"
  direction-toggle:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "3px"
    height: "54px"
  direction-toggle-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 4px"
    height: "48px"
  path-chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "32px"
  draft-chip:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.cell}"
    padding: "0 0 0 12px"
    height: "40px"
  text-field:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.cell}"
    padding: "10px 12px"
    height: "48px"
  history-card:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "12px 16px"
  calendar-day-selected:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.callout}"
    rounded: "{rounded.control}"
    size: "34px"
  month-day-empty:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink-soft}"
    typography: "{typography.footnote}"
    rounded: "4px"
  feeling-key:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "48px"
  feeling-key-selected:
    backgroundColor: "{colors.paper-surface}"
    textColor: "{colors.ink}"
    typography: "{typography.footnote}"
    rounded: "{rounded.control}"
    padding: "0 12px"
    height: "48px"
---

# Design System: Feelings Wheel

## Overview

**Creative North Star: "Watercolor on Paper"**

The app is a sheet of warm paper with one painted object on it: a three ring wheel whose center sits on the bottom edge of the screen, in reach of the thumb. Everything above the wheel is ink on paper. One light title says what the thumb is on, a plain description follows, and quiet hairline pills carry the secondary choices. The wheel is the only place color lives, and there it marks feelings, never decoration.

The wheel behaves like a weighted physical dial. It follows the finger exactly, coasts with friction when thrown, comes to rest on a segment detent with a haptic click, and can be caught mid spin. Once something is picked it is tethered: the pick sits at the top, the next ring spreads its few options across the visible arc, and a drag only stretches against a rubber band before springing home. Everything else in the interface moves little: opacity fades and short exponential ease outs, never decorative bounce.

Density is low and calm. A screen holds one decision at a time: the direction toggle, the current name, the path so far, and at most two actions. The person may be having a hard moment, so nothing pulses for attention and nothing scores or grades. The system runs in light and dark with the same structure; dark swaps paper for a warm near black (night paper) and ink for a warm off white, and the wheel's dimmed segments and selection stroke follow whichever ground is showing. iOS and Android share one look, set in Alegreya Sans with Fraunces for display.

The world refuses the category default of a mood list, an emoji scale or a form. The dial is the interface.

**Key Characteristics:**
- Warm paper and ink in two appearances, with no brand hue.
- A continuous OKLCH spectrum on the wheel, computed per segment angle on a closed hue loop so neighbors blend.
- Jost for titles and headings; Karla for every other word on both platforms.
- Flat surfaces. Depth comes from tone, ring opacity and the hub's paper glow, not shadows.
- A dial with real physics: native driver rotation, per throw friction onto detents, haptic ticks, a rubber band tether.
- Pills for things you tap, a 14 point card for grouped history, 10 point corners for fields.

## Colors

Paper and ink carry the whole interface; the wheel's spectrum is the only chroma, and it always means a feeling.

### Primary
- **Ink** (`ink`, night: `night-ink`): primary text, the fill of the one primary pill, the selected direction segment, the selected calendar day's ring and today's bar. Ink is the accent. There is no other emphasis color for controls.

### Secondary
- **Wheel Spectrum** (`wheel-joy`, `wheel-anger`, `wheel-surprise`, `wheel-fear`, `wheel-sadness`, `wheel-disgust` are the core ring anchors): the six core emotions sit every 60 degrees clockwise from the top, and their OKLCH hues form one closed loop: Joy amber (75), Anger red (25), Surprise rose (350), Fear violet (295), Sadness blue (235), Disgust green (155), then back through yellow green to Joy. Every segment takes its hue from its angular center by interpolating along that loop the short way, at a fixed lightness and chroma per ring: core (87.5%, 0.072), nuanced feeling (81.5%, 0.098), body signal (75.5%, 0.122). They are pastels, a step deeper with each ring out from the hub, and yellows sit up to 5% lighter. On the whole wheel a picked segment drops lightness by 0.03 and adds 0.015 chroma; zoomed in, every ring keeps its own depth. Dimmed segments go to near ground (light 95% / 0.015, dark 30% / 0.02). Every other page takes its colors from the wheel: `markColor` is the outer ring's pastel a touch deeper (3% darker, 0.01 more chroma) so small marks still show. There they appear only as small round marks tied to a named feeling: the 10 point swatch beside the panel name and history rows, the 8 point dots in path chips, the 10 point dots in the check-in pills and the month's key, and the day rings in the week strip. The month grid is the one place color fills a shape: each day's square (see Month Day).

### Neutral
- **Warm Paper** (`paper`, night: `night-paper`): the screen ground behind the panel and wheel, the tab bar, the sheet, the hub glow at the wheel's center, and in dark the selection stroke on the wheel, so a picked segment reads as cut out of the paper.
- **Pressed Paper** (`paper-surface`, night: `night-surface`): grouped surfaces only: the history card, the feelings of a saved check-in, the check-in pills and the day and time bubbles.
- **Soft Ink** (`ink-soft`, night: `night-ink-soft`): descriptions, ring names, guidance lines, time stamps, the privacy line, inactive tab and toggle labels, placeholders, Start over, the sheet's Cancel, and labels on dimmed wheel segments. Meets 4.5:1 on paper and pressed paper.
- **Faint Ink** (`ink-faint`, night: `night-ink-faint`): decorative only: the path chevrons and the fallback swatch.
- **Hairline** (`hair`, night: `night-hair`): pill outlines, the toggle track, list and action separators, the tab bar top border, field borders.
- **Brick** (`danger`, night: `night-danger`): only the save error line and the navigation theme's notification color.

### Named Rules
**The Wheel Owns the Color Rule.** Chroma comes only from the wheel's spectrum and only marks a feeling: a segment, a swatch, a dot, a day's square in the month grid. Buttons, text, surfaces and navigation stay paper and ink in both appearances.

**The Ink Is the Accent Rule.** When a control needs emphasis it fills with ink and its label turns to paper: the one primary pill on a screen, and the chosen side of the direction toggle. No second accent exists. Confirmation is ink too: the saved line is an ink check and ink text, not green.

**The Faint Is Never Text Rule.** Faint Ink is for glyphs and separators. Any word a person must read is Ink or Soft Ink.

## Typography

**Title Font:** Jost 300, 400 and 600 (with the platform sans), loaded through `@expo-google-fonts/jost`
**Body Font:** Karla 400, 500 and 600 (with the platform sans), loaded through `@expo-google-fonts/karla`

**Character:** Lean and clean. Jost at its regular weight names the screen; Karla, a plain, open sans, does the reading and tapping in the same shapes on iOS and Android. Each weight is its own file, so weight is always set through `ui.*` or `headingFace`.

### Hierarchy
- **Display** (Jost 400, 32/47, -0.3): the current feeling name in the check-in panel and the History title. The panel name may shrink to 75% to fit two lines.
- **Prompt** (Jost 400, 28/41): the question the wheel opens with when one feeling is changed.
- **Page** (Jost 300, 36/53, -0.3): the feeling's name at the top of the context sheet.
- **Title** (Jost 400, 27/40, -0.2): each feeling's name on the context sheet when there are two.
- **Headline** (Jost 600, 18/27): the calendar month heading, the day heading in History, the nuanced feeling name in a history row, the empty state line.
- **Note** (Jost 300, 21/31): what the person writes under What happened.
- **Body** (Karla 400, 17/25): other text field input and the sheet's Cancel.
- **Callout** (Karla 400, 16/23): descriptions under the name, button labels (600 primary, 500 outline), secondary history lines, the body signal and the Who and Where labels on the context sheet, the calendar's Today (600), calendar numerals (600 on today and the selected day).
- **Footnote** (Karla 400, 14/20): ring name under the swatch (600), path chip labels, toggle labels (600 selected, 500 not), field labels (600), guidance, the saved line (500), Start over (500), times, counts and the privacy line.
- **Caption** (Karla 400, 12/18): weekday initials only.
- **Tab label** (Karla 500, 11/16): the three tab names.
- **Wheel labels** (Karla, core 16/500, nuanced feeling 14/400, body signal 12/400; choices on a tethered wheel at 16): every segment of every ring carries its label on a free wheel, all the way round, so nothing turns into view blank. Each label belongs to its segment's geometry, never to the wheel's rotation. `src/features/wheel/wheelLabels.ts` fits it from measured Karla glyph widths, in one line, then two, from the preferred size down to a 10 point floor. Core names lie along the arc. Feelings and body signals always run along the radius and read from the hub outward, like book spines: one direction on both rings, at every step of a pick, that never turns over. The rings run off both sides of the phone before a label leans far past upright. Sizes are screen points divided by `layout.scale` and follow the system font scale up to 1.3 times. A label stays on its wedge while the wheel opens or closes around it, and grows and moves with it. On the smallest phones the longest names need more: they run with their two lines closer together, out by the rim where the wedge is widest. The floor is 9.5 points on phones narrower than 375, and 9 on a window of 320x568, today a zoomed iPhone that draws every point larger. `__tests__/wheelLabels.test.ts` holds every label to fitting in English and Spanish from 320x568 to 430x932.

Times, dates, counts and calendar numerals use lining, tabular figures (`figures` in the theme).

### Named Rules
**The Whole Letter Rule.** A line box holds the face from ascender to descender: at least 1.445 times the size for Jost, 1.169 for Karla. Anything shorter cuts the tail off a g or a y. `__tests__/theme.test.ts` holds every size to it.

**The Title Voice Rule.** Jost sets titles, headings and the note a person writes, and nothing else: never a button, a label, a chip or a body line. English titles and headings use title case; everything else, and all Spanish, uses sentence case.

**The Label Contrast Rule.** Each wheel label is white or Ink (#1c1a18), whichever has more contrast against the color the eye actually sees: the segment fill composited at its ring and segment opacity over the current paper. Labels on dimmed segments use Soft Ink. A label that does not fit shrinks to no less than 10 screen points (9 on the smallest window). No label is left off on a phone.

## Layout

The check-in screen keeps the wheel at a fixed size throughout each check-in. Its center sits just above the tab bar. Above it, from the top: the moment being logged as the title ("Tuesday morning"; a date in earlier weeks; the week's dates while another week is on screen), the week as Day Wheels, the panel, and the Day Arc along the wheel's edge. When the space above the wheel is under 300 points, the title drops to 24 points and the Day Arc leaves out its words. The wheel keeps at least 60% of its width-based scale.

The panel says one thing at a time: what to do before a pick; then a pill for each feeling, with either the question its body signal still needs or Add the details. A pill's dot is hollow until its body signal is picked. Tapping a pill, or its wedge again, takes the feeling back. Three is the most, and a fourth tap says so. The meaning of the latest pick shows where there is room.

Content columns cap at 560 points and center on wider screens. The check-in screen measures the phone it opens on, less its safe areas: the wheel takes its share first, and what is left above it sets the rest (`roomFor` in `DayArc.tsx`). Under 270 points the day arc drops its words and the title shrinks; under 230, a zoomed small iPhone, spacing closes up so the main button is never cut off. On the web, an iPhone that reports no status bar for an app on its home screen gets the room for its island anyway (`topEdge.ts`), and a clear strip fixed to the top edge (`TopStrip`) keeps Safari from blurring the title. History is a single scrolling column. The title row carries a gear (SVG, 1.6 stroke) that opens Settings, a page sheet with the daily reminder, the language choice (Español, English, the phone's language) and, on the web, two outline pills to save a copy of every check-in to a file and to restore one. A small Day / Month switch on the title's line drives the whole screen, and the privacy line closes the page, so the first check-in sits near the top. Day shows a one week strip in the region's week order (Sunday first in the US and Mexico, Monday in Spain) and the selected day. Month shows the month in color, its key, the counts (with a "named most often" line once a feeling repeats, never a score) and the month's check-ins under date headings. The height eases between them, the arrows page by week or by month to match, and tapping a day in the month opens it in Day. Each card shows a chevron and opens a detail sheet to edit who, what and where, share that check-in, or delete it. In Day, an outline "Add a check-in" button opens the wheel for the selected day, today or earlier, and saving returns to that day. One outline "Share…" button offers this day, week or month, whichever hold check-ins; in Month it shares the month on screen. Selection controls other than the direction toggle use an ink outline on Pressed Paper, never ink fill. Spacing follows a 4 point rhythm (4, 8, 12, 16, 24, 32). Interactive targets are at least 48 points on Android and 44 on iOS; calendar cells are 44 points tall on iOS and 48 on Android.

### Named Rules
**The One Axis Rule.** The check-in panel is centered, because the wheel is: the name stands over the wedge that was picked. Centered lines stay under 312 points. History and the sheets are read and scanned, so they align left, with counts and controls on the right edge.

**The Thumb Floor Rule.** Feelings are chosen on the wheel at the bottom of the screen; reading and confirming happen in the panel above it. The day and the time of day sit higher because most check-ins are made now and never touch them.

## Elevation & Depth

The system is flat. No component carries a shadow in either appearance. Depth comes from three tonal devices: Pressed Paper surfaces set on Warm Paper, the wheel's ring opacity hierarchy (every ring 1.0 before a pick, except that starting from the body the two inner rings sit at 0.6 so the outer ring leads; then the active ring 1.0, the ring chosen last 0.85, the ring chosen first 0.7, untouched rings 0.6; all rings 0.75 when the path is complete; unchosen core segments 0.3 once a core is picked), and a radial paper glow over the hub (96% to 72% to 0% opacity across 144 units) that makes the center read as a well. The hub and its glow stay still while the dial turns under them. The context sheet uses the platform's page sheet presentation and its native depth.

### Named Rules
**The Flat Paper Rule.** Surfaces never lift. If something needs to stand apart, it changes tone or opacity, never casts a shadow.

## Shapes

Three corner values carry the whole form language. Anything a person taps to act or choose is a full pill (999): buttons, the direction toggle and its segments, path chips, the calendar's selected day. Grouped content sits in a 14 point card (the history list). The note's box has 20 point corners; the band in the day and time columns and the share preview have 10. Pill and field outlines are two device hairlines in Hairline; rules between history rows are one. Color marks are circles (10 point swatches, 8 point dots, the calendar's day rings), except the month grid's day squares, which have 4 point corners. The wheel itself is pure annular wedges separated by a fine seam (white at 45% on light, night paper at 60% on dark, 0.6 units wide); the selected or screen reader focused segment gets a 1.5 unit stroke in white on light and in the paper color on dark. Icons are SVG line drawings at a 1.6 stroke with round caps on a 16 or 24 unit grid, all in `src/ui/Icons.tsx`: chevrons, close, check, the half dial tab icon and the calendar tab icon.

## Components

### Buttons
Calm, low, and never more than one filled at a time. One shared `PillButton`.
- **Shape:** full pill (999) that hugs its words: 40 points tall, 16 point side padding, two hairline outline. Small bubbles are 32 tall with 10 point sides and stand 6 apart, 12 between rows that wrap. All of them come from `bubble` in the theme, whose `slop` keeps the touch target 48 points tall, and at least 44 in rows that wrap. Anything drawn smaller than a thumb is a `Tap`, which gives a browser the same reach and tells it what is chosen.
- **Primary:** Ink fill, paper label, Callout 600. One per view: Log this, Save.
- **Outline:** transparent with a Hairline outline, Ink label, Callout 500: Add another feeling, Share….
- **Pressed:** opacity 0.72 and scale 0.98. Disabled: opacity 0.4.
- **Inline text action:** Start over sits at the end of the path chips as Footnote 500 in Soft Ink, dimming to 0.5 when pressed.

### Day Wheels
The week on the check-in screen (`WeekRings`). Each day has the same soft ring as History's week (`DayRing`): the core emotions named that day in the wheel's order, each as long as its share, fading into the next. A past day without check-ins has a Hairline ring; a day to come has none and its number is faded. The chosen day has an Ink circle around it and fills in as feelings are tapped, before anything is saved. Swipe for earlier weeks. Every week keeps its place in the strip, empty until it is near, because Safari on some iPhones counts pages to know where it is. On a phone 320 points wide the rings shrink so neighbors never touch.

### Day Arc
Four Time Marks on a path 36 points outside the wheel, sharing its center (`DayArc`): morning, afternoon, evening, all day. The chosen one sits in a 44 point disc with an Ink outline and a bold word. Parts of today that have not come are faded and cannot be picked. Picking the part it is now means now, to the minute.

### Holding a Word
A still finger on the wheel for 380 ms outlines the wedge in dark ink, heavier in dark mode, and puts the word's name and description where the prompt was. Lifting the finger picks nothing and the words stay to be read; the next touch lets them go. Once a feeling is finished they show only while the finger is down, so Add the details comes straight back. On a small phone the description takes the room of the pills, which wait under it. A finger that stops a turning wheel is not asking.

### Time Mark
The small round picture beside a time (`TimeMark`): the sky over the same three hills, with a sunrise until noon, a high sun until five, then a moon and stars until five in the morning. A whole day is day on the left and night on the right. The pictures are flat shapes with their own muted colors, the same in light and dark, and hold no words or fine detail because they show at 18 to 34 points: 34 on the path over the wheel, 20 in the time bubble, 18 in History. On the path the chosen one sits in a 44 point Ink ring. Always decoration; the words beside it say the same.

### Moments
A page to read back through (`MomentsScreen`). It opens on the latest notes, under a search field and one closed drop-down line, Show. The line opens in place on Surface to Latest notes, Starred, Feeling and Body. Feeling leads down through the core emotion, the feeling and its body signal; Body through six areas from the head down (`bodyAreas.ts`), the signal and the feelings named with it. Each pick closes its line and opens the next one under it (`DropDown`, `path.ts`). A line with a single choice is filled in already and has no chevron. Any lets go of a line and everything under it. Lines and choices are at least 48 points tall; feelings keep their dot, and counts stay in the wheel's order, never ranked.

The search field looks through every note, person, place, feeling and body signal while the person types; the drop-down steps aside for the results. The star is the 1.6 stroke icon, filled with Ink when on; it means "come back to this" and never "good".

A row has no card: the day stands in a left column in Title over its weekday, then the feelings, the time, the note in Ink, and who and where in Soft Ink, with a Hairline between rows and a heading for each month. Tapping a row opens the saved check-in.

### Direction Toggle
- **Style:** a full width pill track with a Hairline outline, 3 point inset and 3 point gap. Two equal segments, 40 points tall, labels may wrap to two lines.
- **State:** the selected segment fills with Ink and its Footnote label turns paper at 600; the other stays transparent with a Soft Ink label at 500 and dims to 0.6 when pressed. Exposed as a tab list.

### Chips
- **Path chips:** the chosen rings in order, separated by Faint Ink chevrons. Hairline pill, 32 points tall with extra vertical hit area, 12 point side padding, an 8 point spectrum dot and an Ink Footnote label. Tapping a chip clears that ring and every ring after it.
- **Check-in pills:** the feelings picked so far, side by side above the wheel. Pressed Paper, a small bubble with a Hairline outline, a 10 point dot that is hollow until the body signal is picked, the feeling in Callout 500 and a close icon in Soft Ink. Tapping one takes it back. They scroll sideways when they do not fit.
- **Choice pills:** shortcuts that fill in an answer: recent people and places under Who and Where (the last four of each), and Morning, Afternoon, Evening and All day under the time. Hairline pill, a small bubble, Footnote 500; the one in use has an Ink outline on Pressed Paper. A second tap on a person or place takes it back.

### Context Sheet
A page for the feelings. Their core colors fill the top at 62% over the paper (36% in dark) and fade into it just below the day and the time (`FeelingWash`). One feeling is one color. Two or three stand side by side in the order they were picked and blend into each other, thinning toward the paper where they meet so the middle stays light. The color scrolls away with the page, and Ink stays at 4.5:1 or more over its strongest part. A single feeling's name stands centered in the Page size with its body signal under it. Two or three stand in even columns, each over its own color, in the Title size for two and Headline for three.

When it happened is two small centered bubbles, the day ("Tue, Dec 29") and the time with its Time Mark. Tapping one opens columns to scroll, three rows tall, never later than now; All day sits under the time.

What happened is a clear white box (`clear`, 72% white, or 7% paper in dark) with 20 point corners and a Hairline outline, so the page's color shows through its top. It opens four lines tall and grows with the note. The question is the placeholder, the note is set in the Note size, and Say it instead sits at the foot of the box. Say it instead types speech into it. The app listens only where the device turns speech into text without a server, and no sound is kept. It listens in the app's language; on Android 14 and up with both languages on the phone, it follows whichever of English or Spanish is spoken. On other phones the button opens the keyboard, and a line at the top of the box points to its microphone and says the keyboard's settings decide how it handles a voice.

Who and Where are one row each: a short label, the recent answers as small bubbles, and a plus that opens a line to write another. The line is already open when there is nothing recent. Everything is optional, so Save check-in sits in a footer that stays in view above the keyboard. The note, Who and Where are the same fields (`ContextFields`) in a new check-in and a saved one.

### Saved Check-in
The sheet opened from History. The same day and time bubbles come first. Each feeling has Change, which opens the wheel full screen on that feeling, and a remove target while more than one is left; Add another feeling shows until there are three. Nothing is stored until Save.

### Help
Every page has a question mark in a ring at the end of its title row (`HelpButton`). It opens the questions about that page, one answer at a time, and a way to see the tutorial again. The tutorial (`Tour`) shows once, the first time a page opens: the page dims under Scrim around one part, and a short card beside it says what the part does, with Skip and Next. It never says more than the page needs, and the pages carry no instructions of their own. All of it is written into the app; nothing is sent anywhere.

### Share Sheet
One row of closed pills says what will go: dates, feelings, kind of file. Each opens its choices under the row. No labels stand over them; the question button explains them. The dates (this day, this week, this month, since I last shared, everything, or a From and a To day), for what to include (all feelings, which opens the core emotions with their dots, and starred check-ins) and the kind (Picture, PDF, Text; phone builds have text only). A feeling that was not chosen is left out of every check-in that goes. Then a preview of exactly what will be sent, with Share or Download in the footer. Two check-ins or more open with a count and up to five feelings and five body signals, the ones named most. Counts only, never a reading of them. The picture and the PDF are always the light palette, whatever the phone shows, because others read them. Times stand in a left column; each feeling keeps its own dot, name and "core · body signal" line, so several in one check-in stay apart. A hairline separates check-ins. A check-in is never split across pages, and a new page repeats the date.

### Cards / Containers
- **Corner Style:** 14 point card.
- **Background:** Pressed Paper on Warm Paper.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** none; rows inside are separated by a one hairline rule.
- **Internal Padding:** 16 points across, 12 points down, 8 point gap between lines. A row shows the time, then each feeling as a 10 point core swatch with the nuanced feeling in Headline and "core · body signal" in Callout Soft Ink, then any who, where (Soft Ink) and what (Ink). Long press, or the screen reader's delete action, asks before deleting.

### Inputs / Fields
What happened is a clear box, and Who and Where stand on one Hairline rule each (see Context Sheet). Other fields follow these:
- **Style:** Pressed Paper fill, Hairline outline, 10 point corners, 48 point minimum height, Body text in Ink, placeholder in Soft Ink, 12 by 10 point padding.
- **Label:** Footnote 600 in Soft Ink, 4 points above the field.
- **Focus:** the native caret and selection in Ink; no glow or border change.
- **Error:** a Callout line in Brick below the fields.

### Navigation
- **Tab bar:** three tabs, Check in, History and Moments, on Warm Paper with a Hairline top border. Active tint Ink, inactive Soft Ink, Tab label type, line icons (a half dial, a calendar and a book).
- **Calendar header:** the month name in Headline, a Today text action in Callout 600 when away from the current month, and 48 point chevron buttons that dim to 0.5 when pressed. The grid crossfades when the month changes.

### Calendar Day
- **Default:** Callout numeral in Ink, tabular figures, inside a 4 point ring (`DayRing`) in the core colors named that day, each as long as its share, at the month grid's third depth and fading into the next. A past day without check-ins has a Hairline ring, a day to come has none.
- **Today:** numeral at 600 with a 12 by 2 point Ink bar beneath it.
- **Selected:** a 34 point Pressed Paper pill with a 1.5 point Ink ring and the numeral at 600.

### Month Day
- **Square:** each day is a square with 4 point corners, 4 points from its neighbors. A past day without check-ins is Pressed Paper; a day to come is a Hairline outline. Today has a 2 point Ink outline drawn in the gap, so its square matches the rest.
- **Feelings:** the core emotions named that day run downward in the wheel's order, each as tall as its share of the day. Across means days; down means feelings. Neighbors fade into each other, so no hard edge cuts through the number.
- **Depth:** the whole square deepens with each check-in, in four steps from 1 to 4 or more (light 34, 54, 76, 100% over the paper; dark 32, 46, 60, 100%). It counts and never scores. The legend under the grid, "Check-ins a day", shows the steps in Soft Ink because they mean the same for every feeling. With a feeling picked in the key, depth counts only the check-ins that named it.
- **Number:** Footnote 500 in the top left corner, 600 on today. On color it is white or Ink by the Label Contrast Rule; `__tests__/dayDepth.test.ts` holds it to 4.5:1 on every color, depth and fade. On a day without color it is Soft Ink, or Ink today.
- **Key:** one Hairline pill per core emotion named that month, in the wheel's order and never ranked: swatch, name, count. Each hugs its words and the row wraps. Tapping one shows only its days, with an Ink outline on Pressed Paper; tapping again shows all.
- **Never color alone:** fear and sadness, and anger and surprise, look alike to some color-blind readers. The key, its tap to show one feeling, and each day's spoken label carry the names.
- **Size:** `calendarLayout.ts` fits the grid. On phones too narrow for seven touch targets the columns reach into the page gutter; on wider ones the squares grow with them; on a phone on its side rows stay at the touch minimum.

### People and Places
Below the feeling key in Month, for a month where a check-in notes a person or a place. Small choice pills with a count in one wrapping row, people first, then places.
- **Threshold:** a name shows once three check-ins in the month note it, so one hard day never looks like a pattern. Before that, one line says so. At most six of each.
- **Order:** alphabetical, never by count. A ranking would read as a verdict.
- **Picking one:** the calendar, the key and the list all narrow to the check-ins that note it. Every feeling keeps its place in the key; one with nothing to show reads 0 in Soft Ink with a faded dot, never faded words. A feeling can be picked on top. The line above the list says what is shown ("Sam: 5 of 12 check-ins") with a Show all action, and Share sends what is shown and names the filter.
- **Words:** counts and names only. Never "trigger", "pattern", "because" or a comparison between people. The hint says it: "This shows what you noted, not why."
- **Spellings:** capitals, accents and spacing are evened out, and "Sam and Mom" counts for both (`mentions.ts`).

### App Icon
The wheel's inner two rings, hub set toward the bottom right so the dial runs out of the square, on Warm Paper. The wheel is turned a quarter so amber, coral and pink face out. `scripts/make-icons.mjs` draws every size from the real segments; change it there. The web version's home screen icons set the dial about a tenth smaller. The splash keeps the centered half dial.

### Panel Transitions
The panel's name, meta line and description crossfade in 160 ms when the focus changes, and the selected day's content in History does the same. Opacity only, on the native driver; nothing slides. The saved line (an ink check and "Saved") replaces nothing and clears itself after four seconds.

### The Wheel (signature component)
Three concentric rings (core emotion, nuanced feeling, body signal) drawn as one SVG whose center sits on the bottom edge, inside a rotating view on the native driver; dragging, coasting and settling never re-render React. Geometry lives in a 375 by 780 viewBox and converts to screen points through `layout.scale`.
- **Rings:** one critically damped spring (stiffness 240, damping 31) moves everything a tap sets off: ring sizes, wedge edges, colors, words, the hub glow and the turn to the top. No wedge is swapped for another. The picked one opens, its neighbors slide out below the edge of the phone, and the next ring spreads (`src/features/wheel/wheelScene.ts`). It settles in about half a second and never passes its target. A tap mid way starts from what is on screen. The hub glow rests at 75% at the second ring and 55% at the third. A closed ring of feelings or body signals keeps a depth of at least 109, so the name of a pick stays as it was. Starting from the body reverses the order: the outer ring is active first.
- **Several feelings:** on the check-in screen a tap on a core zooms in on its feelings, and a tap on a feeling zooms in on its body signals, tethered as below. A finished feeling brings the whole wheel back, free, with every ring open to a tap: picked wedges keep their color and the rest step back to 32%. Back sits in the empty middle of the wheel while it is zoomed in and steps out one ring at a time; a tap on the core goes all the way out. A tap on the Check in tab while it is open starts over: no feelings, today, now. Coming from another tab keeps what was picked. Android's back button does the same.
- **Free spin:** before a pick every ring shows all its segments. Drag follows the finger as an angle around the hub after a 6 point slop. Release velocity comes from the last 80 ms of samples, capped at 2.5 degrees per ms. A throw coasts with friction near 0.9972 per ms, retuned per throw (between 0.99 and 0.9988) so the coast ends exactly on the nearest detent, and a soft spring carries the last degree or two. Slow releases spring straight to the nearest detent. Touching a moving wheel catches it. Each new segment passing the top gives a selection haptic, at most one every 35 ms.
- **Pick:** the wedge under the finger darkens as it is touched. A tap picks it with a light impact haptic and turns it to the top the short way. Nothing scales or springs back. A tap on a chosen segment clears it.
- **Tethered:** after a pick the picked core sits at the top and the ring being chosen spreads its options evenly across the arc that is on screen, so nothing needs spinning to reach. Dragging stretches against a rubber band that approaches 28 degrees and springs back on release.
- **Screen readers:** the wheel is one adjustable control. Swipe up or down moves through the active ring's segments (the wheel turns to show each one and the panel describes it); double tap picks.
- **Reduce Motion:** ring resizing, snapping and settling land at once; coasting is removed.

## Do's and Don'ts

### Do:
- **Do** compute every feeling color from the wheel's OKLCH model (the closed hue loop Joy 75, Anger 25, Surprise 350, Fear 295, Sadness 235, Disgust 155; core 87.5% / 0.072, nuanced feeling 81.5% / 0.098, body signal 75.5% / 0.122) through `colorAt`, and take every other feeling color (dots, day rings, the month grid, the journal page, Moments) from the same pastels through `markColor`.
- **Do** pair every color mark with the feeling's name in text.
- **Do** use the shared `PillButton` for every pill action, with Ink fill for the single primary action and a Hairline outline for the rest.
- **Do** keep interactive targets at 48 points on Android and 44 on iOS or more.
- **Do** set titles and headings in Jost and everything else in Karla through `ui.*` or `type.*`.
- **Do** define every new color in both the light and the night palette in `src/theme`.
- **Do** drive rotation, drag and fades with `Animated` values on the native driver, carry the finger's velocity into springs and decays, and keep timing curves to UI state changes at 160 to 420 ms with an exponential ease out.
- **Do** give every animation a Reduce Motion path that lands on the end state at once.
- **Do** size wheel labels in screen points divided by `layout.scale`, with a 10 point floor.

### Don't:
- **Don't** put spectrum color on buttons, text, backgrounds, borders or navigation. The one background is the feelings' own colors at the top of the context sheet.
- **Don't** introduce a brand accent hue or a green success color; emphasis and confirmation are Ink.
- **Don't** add shadows or elevation to any surface.
- **Don't** set any word a person must read in Faint Ink.
- **Don't** use Brick for feelings, or color a feeling as good or bad; it marks only failed saves.
- **Don't** replace the dial with a mood list, emoji scale or form.
- **Don't** use Jost for labels, chips, buttons or body lines, apart from the note a person writes.
- **Don't** let the wheel stop and then snap; a throw lands on its detent in one motion.
- **Don't** draw icons with Unicode glyphs or emoji; add them to `Icons.tsx` at the 1.6 stroke. The Time Mark is the one painted set.
