# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

Someone who opens the app and thinks "I honestly don't know what I'm feeling." They may be calm or in a
hard moment, on the bus or in bed. Some also want to:

- keep a record between therapy appointments
- find words to say to someone they live with
- write privately and read it back weeks later

Nobody else reads what they save unless they share it.

## Product Purpose

Help a person answer "What exactly am I feeling?" in words that are theirs, and keep the answer if they
want it. It works when they close the app with a better word, or with an honest "I'm not sure yet", and
when what they saved is there weeks later.

## Three ways to use it

1. **Look and leave.** Turn the wheel, read what words mean, close it. Nothing is saved.
2. **Five seconds.** Tap a word, tap Save check-in.
3. **Write.** Add a note, who was there and where, now or later. Come back to it in the journal.

## Positioning

One dial for feelings and for the body, and a real place to start for someone with no word yet.

## Capabilities and Constraints

- Expo app for iOS, Android and the web, with one look. The web version runs today. The phone apps are not in the stores.
- Check-ins stay on the device: SQLite on phones, IndexedDB in a browser. No accounts, no server, no analytics.
- A check-in holds up to five feelings, up to six sensations, a note, people, a place and a time. Any one feeling, sensation or note is enough. A broad word is enough. It can be for a past day or a whole day, never the future.
- Choosing a sensation never chooses a feeling. The app may offer words that fit, and says they are only ideas.
- The journal holds every check-in. It can be searched, narrowed, changed, starred and deleted.
- Patterns shows a month, or all of them: the days, the feelings, where in the body they were felt, and for one feeling when, where and with whom. It says out of how many, and lists the check-ins behind it.
- Sharing is always started by the person, who sees exactly what will go. The web makes a picture, a PDF or text. An iPhone makes a picture or text, from build 3 on. Android shares text.
- English and Spanish. Light and dark. Both follow the device until changed in Settings.
- 68 feelings, 32 sensations. See `docs/vocabulary.md`.

## Words the app uses

Check-in, feeling, body sensation, note, journal, patterns, "Save check-in".

## Brand Commitments

- The name is Somatic Canvas, chosen on December 31, 2026. It was Feelings Wheel before, and what the app saves still goes by `feelings-wheel` so that every version finds it. Never change that one.
- The visual world of the May 2026 prototype (`docs/design/prototype/`) is the direction to refine.

## Evidence on Hand

None that supports a claim. There are no user counts, clinical reviews or measured outcomes. Do not claim any.
A few first reactions are in `docs/feedback.md`. They may be quoted word for word and without a name, as what one
person said. They say nothing about whether the app helps.

## Product Principles

1. **Private by construction.** Nothing leaves unless the person sends it.
2. **Name, never score.** No grades, streaks, diagnoses, or good and bad feelings.
3. **Nothing is required.** Not a feeling, a sensation, a note or a return visit.
4. **Not knowing is an answer.** The app helps someone look and lets them stop.
5. **The person decides what it means.** The app counts. It does not explain.
6. **Say only what is true.** "Saved" means saved.

## Accessibility & Inclusion

- Every word on the wheel can be reached without turning it: by screen reader, keyboard, search or list.
- Text follows the system size. Reduce Motion is honored. Color never carries meaning alone.
