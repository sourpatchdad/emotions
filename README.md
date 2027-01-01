# Somatic Canvas

For when "fine" isn't quite right, and you can't say what is.

<p align="center">
  <a href="docs/film/somatic-canvas.mp4"><img src="docs/images/film.webp" width="300" alt="The app from morning to night: turning the wheel, picking Hopeful and Warm chest, writing a note, reading the journal, seeing the patterns of a month, and the wheel in dark mode."></a>
</p>

> "This is incredible"
>
> A friend, shown the app for the first time

[Watch it with sound](docs/film/somatic-canvas.mp4) (28 seconds). The same friend asked if you can pick more than one word, "from anywhere in
the wheel". You can, and [this one shows it](docs/film/from-anywhere.mp4) (24 seconds).

Somatic Canvas is a private check-in for what you feel and what your body is doing. Turn the wheel,
tap a word that fits, and save it. That takes about five seconds. Or read, look around and close it.

<p align="center">
  <img src="docs/images/pick.gif" width="300" alt="A tap on Joy opens it on closer words. A tap on Grateful and one on Warm chest pick them, and Save check-in keeps them.">
</p>

![Three screens: the whole wheel under a small evening landscape, the wheel opened on Joy, and a page of plain descriptions for someone who is not sure.](docs/images/check-in.png)

## When you don't know what you feel

Tap "I'm not sure". You can describe it in your own words, read what each family of feelings is
like, or start with your body: a tight chest, a warm face, heavy arms. The app shows words that may
fit and never picks one for you. You can save the sensation or a line of writing with no feeling at all.

Hold a finger on any word to read what it means.

## Looking back

![Three screens: the journal with a soft painting in the corner of each check-in, one check-in with its painting and note, and patterns in Spanish in dark mode.](docs/images/looking-back.png)

- **Journal** keeps every check-in. Search it, narrow it by feeling, sensation, person, place or
  date, or open the calendar. Each one has its own
  small painting, drawn from its feelings and its hour. You can change or delete any of them.
- **Patterns** shows a month at a glance: the days in the colors you recorded, and where in your body you felt them. Tap a
  day, a feeling or a place on the body to see when it comes up, where, with whom, and the check-ins behind it. It never says why.
- **Share** makes a picture, a PDF or text on the web, and a picture or text on a phone. You choose the days and
  the details, and see exactly what will go before it does.

## Your check-ins stay with you

There are no accounts, no analytics and no server that receives check-ins. Check-ins are kept on your
phone, or in your browser if you use the web version. They leave when you share them or save a copy.
[docs/privacy.md](docs/privacy.md) says what is stored, where, and what can delete it.

This is a private log. It does not diagnose or treat anything.

## Where it stands

The iPhone app is in TestFlight, for the people who make it and anyone they send the link to. The web demo shows
`main` and the ideas being tried. Each keeps its own check-ins, and nothing on the demo changes the installed app.
Android builds from the same code. Neither app is in a store. English and Spanish, light and dark.

## Run it

You need Node 24.

```
npm ci
npx expo start
```

Press `w` for the browser, or open it on a phone with Expo Go. To host the web version, see
[deploy/README.md](deploy/README.md).

## Work on it

`npm run verify` runs every check: types, lint, unit tests, the web build and the browser tests.

- [CONTRIBUTING.md](CONTRIBUTING.md): how to make a change.
- [PRODUCT.md](PRODUCT.md): who it is for and what it must never do.
- [DESIGN.md](DESIGN.md): color, type, spacing and how the wheel moves.
- [docs/architecture.md](docs/architecture.md): where things are and how check-ins are stored.
- [docs/vocabulary.md](docs/vocabulary.md): the words, where they come from and how to change them.
- [docs/safety-message.md](docs/safety-message.md) and [docs/spanish-review.md](docs/spanish-review.md): what waits for a professional and for a native speaker.
- [docs/native-builds.md](docs/native-builds.md): how the phone apps are built, and where the icons come from.
- [docs/ios-releases.md](docs/ios-releases.md): how a build reaches TestFlight, and what to do when Apple refuses one.
- [docs/store-releases.md](docs/store-releases.md) and [docs/release-readiness.md](docs/release-readiness.md): what the store pages say, how they get there, and what is left before the app is public.
- [docs/writing.md](docs/writing.md): how everything here is written.
- [docs/feedback.md](docs/feedback.md): what people said about the app, what it does today and what is still open.
- [docs/testing.md](docs/testing.md): what the tests cover and what still needs a phone.
- [AGENTS.md](AGENTS.md): the rules for everyone who changes this repo, people and coding agents.

The pictures and films come from the app, with made-up check-ins. After a visual change, run
`npm run build:web` and then `npm run screenshots`.
