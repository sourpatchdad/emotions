# Feelings Wheel

A check-in for how you feel and where you feel it, on one dial you turn with your thumb.

<p align="center">
  <img src="docs/images/pick.gif" width="300" alt="A tap on Joy opens the wheel on its feelings. A tap on Grateful opens it on body signals. A tap on Warm chest brings the whole wheel back with the pick in color.">
</p>

Start with a plain word like joy or anger. The wheel opens on the feelings inside it, then on what
your body might be doing: a warm chest, a clenched jaw, a slow breath. Hold a finger on any word to
read what it means. Pick up to three feelings at once, because a day can hold gratitude and
frustration at the same dinner table.

![Three screens: the whole wheel on a Thursday evening, the wheel opened on Joy, and the details page for Grateful and Frustrated, its top washed in the colors of both.](docs/images/check-in.png)

When you want to say more, the next page takes the colors of the feelings you picked. Write a line
about what happened, or note who was there and where you were. You can skip all of it.

## Looking Back

![Three screens: a month of check-ins as colored squares, the Moments page open on Joy, and the wheel in Spanish in dark mode.](docs/images/looking-back.png)

History shows a month as squares, each in the colors of the feelings you named that day. Tap a day to
read it. Narrow the month to one feeling, or to a person or place you mention often.

Moments gathers what you wrote, newest first. Search for a word, a name or a place, or read back by
one feeling or one part of the body. Star a check-in you want to come back to.

The app counts what you noted. It does not score your days or tell you why you felt something.

## Your Check-ins Stay With You

The app has no accounts, no server that stores entries and no analytics. Check-ins live on the phone,
or in your browser if you use the web version. They leave when you share them or save a copy
yourself. You choose the days, the feelings and who sees them, a therapist included.

This is a private log and not a medical tool. It does not diagnose or treat anything.

## Made for a Hard Moment

- The wheel sits under your thumb, so one hand is enough.
- VoiceOver and TalkBack treat the wheel as one control: swipe to move through it, double tap to pick.
- Text follows the size set on your phone. With Reduce Motion on, the wheel changes without moving.
- English and Spanish, in light and dark.

## Where It Stands

The app is in testing. The web version runs today and can be added to a phone's home screen. The
iPhone and Android apps build from this same code and are not in the stores yet.

## Run It

You need a current version of Node.

```
npm install
npx expo start
```

Open it on a phone with Expo Go, or press `w` for the browser. To host the web version, see
[deploy/README.md](deploy/README.md).

Before a commit:

```
npm run typecheck
npx jest
```

## Work on It

- [PRODUCT.md](PRODUCT.md): who the app is for and what it must never do.
- [DESIGN.md](DESIGN.md): color, type, spacing and how the wheel moves.
- [AGENTS.md](AGENTS.md): the rules for everyone who changes this repo, people and coding agents.

The pictures above come from the app, with made-up check-ins. After a design change, take them again:

```
npx expo export --platform web
npm install --no-save playwright-core
node scripts/screenshots.mjs
```
