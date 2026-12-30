# The words

The app names 68 feelings in 10 families, and 32 body sensations in 6 areas, in English and Spanish.

They live in `src/domain/vocabulary/`:

- `feelings.ts`: families and feelings
- `sensations.ts`: what a person can notice in the body
- `suggestions.ts`: a few feelings to offer someone who starts from a sensation
- `earlierSignals.ts`: the body signals earlier versions saved

## Where they come from

The names and definitions were written for this app, starting from the words its first version used.
They are ordinary words for ordinary feelings. No published wheel, list or questionnaire was copied.

They have not been tested or reviewed by a clinician. The families are a way to find a word. They are
not a theory of emotion. The app must not claim more than that.

A sensation belongs to no feeling. The suggestions come from everyday speech, such as butterflies
before a date. Each list crosses families on purpose, so the app never answers a racing heart with
fear alone.

## How a definition is written

- Say what it is like from the inside, in words a tired person understands: "You're on edge, even if
  you can't say why."
- Set it apart from its neighbors. Worried has a subject. Anxious may not.
- Do not say what caused it, what it means or what to do.
- No clinical terms, no judging, no metaphor that needs explaining.
- Spanish is written as Spanish, not translated. Feelings are nouns there (Gratitud), so a word reads the
  same for everyone.

## Change something

| You want to | Do this |
|---|---|
| Reword a name or definition | Edit it. Keep the meaning: saved check-ins show the new words |
| Move a feeling to another family | Change `family`. Never the id |
| Add a feeling | Add it with a new id. Add the id to `savedForever.test.ts` |
| Remove a feeling | Do not delete it. People have saved it. Ask first |
| Reuse an id | Never |

An id such as `disgust.ashamed` can sit under Shame. The id is only the name of the row.

Then run `npm test`. It checks that ids are unique and none has gone, that both languages are
complete, that every suggestion exists and crosses families, and that each word fits on the wheel. A
name that does not fit fails `wheelLabels.test.ts`.

## For a professional to look at before a public release

- **Words that can mean someone is not safe:** Hopeless, Helpless, and "worthless" and "no point", which
  find Ashamed and Hopeless in search. What should follow, if anything? Searching for
  words such as "suicidal" or "no quiero vivir" shows a line about emergency numbers and people to trust,
  above the full lists of words. The phrases are in `mayBeUrgent`. Are they the right ones, and is it the right line?
- **Words close to dissociation or trauma:** Numb, Disconnected, Frozen in place.
- **Words that are also diagnoses:** "depressed", "panic" and "anxiety" are only search words that lead to
  everyday feelings.
- **Ashamed and Guilty, Grieving and Heartbroken:** is the line between them right?
- **Spanish:** Susto is also a folk illness in parts of Latin America. Conmoción is also a concussion.
- **Jealous and envious** lead to Resentful. They may deserve a place of their own.
- **Sensations that can be medical:** tight chest, racing heart, shallow breathing, numb body.
- **Which feelings are suggested beside a sensation.**
