# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Users

People doing a personal self check-in: they open the app a few times a day, or in a hard moment, to name what they feel and where they feel it in the body. Some of them are in therapy and may choose to show or share their own history with a therapist. Nobody else reviews entries. The person is the only reader of their data.

## Product Purpose

A feelings wheel that helps a person move from a vague state to a named feeling and a body signal, then keep a private log of those check-ins over time. Success is a check-in that takes under a minute, leaves the person with a more precise word for what they feel, and builds a history they can look back on.

## Positioning

The whole interaction is one dial with three rings: core emotion, nuanced feeling, and body signal. A person can start from the inside (a feeling first) or the outside (a body sensation first), which suits people who notice the body before they can name the feeling.

## Operating Context

- One-handed phone use, often in a charged emotional moment. The wheel sits at the bottom of the screen within thumb reach; text and decisions sit above it.
- A check-in is: tap one to three feelings on the wheel, each with a body signal (from either end), optionally change the day or time of day and note who was there, what happened and where, then save it.
- Looking back happens in a calendar history of past check-ins. The month can be narrowed to a person or place noted in at least three check-ins, to see which feelings were named there. It counts what was written and never suggests a cause.
- Sharing with a therapist is something the person does themselves, from their own device.

## Capabilities and Constraints

- Expo (SDK 58) React Native app for iOS and Android with one shared look. Respect each OS's safe areas, gestures, system font scaling and accessibility services. The Platform value records iOS conventions as the primary reference; Android ships the same design.
- All data stays on the device (SQLite). No accounts, no server sync, no analytics on entry content. The product does not store health records for anyone else and is not a clinical or HIPAA-covered tool. The scaffolded auth and sync stubs are out of scope.
- Emotion taxonomy: 6 core emotions, each with nuanced feelings, each with 2 to 3 body signals, in `src/data/emotions.ts`.
- A check-in holds one to three feelings (core, nuanced feeling, body signal), then an optional when / who / what / where step. A check-in can be logged for a past day, never a future one, at a time or for the whole day. A saved check-in can be changed later: its day and time, its feelings and its notes. A person can star a check-in to find it again. Past check-ins can be searched by any word in them, and read back by feeling or by where in the body they were felt. Sharing covers any range of days, narrowed to starred check-ins or chosen core emotions if the person likes; on the web it makes a picture (PNG), a PDF or plain text on the device, and phone builds share plain text through the OS share sheet. The app remembers only the day something was last shared, on the device, to offer "since I last shared".
- Terminology: "core emotion", "nuanced feeling", "body signal", "check-in", "Log this".
- Ships in English and Spanish, following the device language (`src/i18n`, `src/data/emotions.es.ts`). Light and dark appearance follow the system setting.

## Brand Commitments

- Name in the codebase: "emotions"; the prototype calls it "Feelings Wheel". A final product name is undecided.
- The visual world of the May 2026 prototype (`Feelings Wheel.zip`, `_design_export/`, `Design_Tokens_Standalone.html`) is the confirmed direction to refine.

## Evidence on Hand

- Emotion, nuance and body-signal names with one-line descriptions in `src/data/emotions.ts`.
- No testimonials, clinical validation, user counts or endorsements exist. Do not claim therapeutic outcomes.

## Product Principles

1. Private by construction: the person's entries never leave the device unless they share them or save a copy to a file they keep.
2. Naming over scoring: the app helps find a word; it never grades, diagnoses or rates a feeling as good or bad.
3. Calm under stress: every check-in step works with one thumb, slowly, in a bad moment.
4. Body and feeling are equal entry points.

## Accessibility & Inclusion

- Works with VoiceOver and TalkBack: every wheel segment needs an accessible path that does not depend on spinning the dial.
- Honors Dynamic Type and font scaling in the text panel, and reduced-motion settings for the wheel animations.
- Color is never the only carrier of meaning on the wheel; every segment is labeled by name.
