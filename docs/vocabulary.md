# The words

The app names 68 feelings in 10 families, and 32 body sensations in 6 areas, in English and Spanish.

They live in `src/domain/vocabulary/`:

- `feelings.ts`: families and feelings
- `sensations.ts`: what a person can notice in the body
- `suggestions.ts`: a few feelings to offer someone who starts from a sensation
- `phrases.ts`: things people say, and the words they may be looking for
- `search.ts`: how a sentence is matched
- `earlierSignals.ts`: the body signals earlier versions saved

## Where they come from

The names and definitions were written for this app, starting from the words its first version used.
They are ordinary words for ordinary feelings. No published wheel, list or questionnaire was copied.

They have not been tested or reviewed by a clinician. The families are a way to find a word. They are
not a theory of emotion. The app must not claim more than that.

A sensation belongs to no feeling. The suggestions come from everyday speech, such as butterflies
before a date. Each list crosses families on purpose, so the app never answers a racing heart with
fear alone.

On the wheel each sensation stands beside one family that its own list names (`BESIDE` in the same file). It has to stand
somewhere, and there it is easier to find. The app never says that the two belong together, and picking one never picks the other.

## How a definition is written

- Say what it is like from the inside, in words a tired person understands: "You're on edge, even if
  you can't say why."
- Set it apart from its neighbors. Worried has a subject. Anxious may not.
- Do not say what caused it, what it means or what to do.
- No clinical terms, no judging, no metaphor that needs explaining.
- Spanish is written as Spanish, not translated. Feelings are nouns there (Gratitud), so a word reads the
  same for everyone.

## How the search reads a sentence

"Describe it in your own words" is matched on the device, by rules a person can follow. It offers
possibilities. It never says what someone feels.

1. **Phrases come before words.** "Left alone" is read as wanting space, and "alone" inside it is not
   read again as lonely. A phrase in `phrases.ts` lists several readings, the likeliest first.
2. **"Not" is heard.** "I'm not really that happy" leaves out the happy words and finds what is listed
   for "not happy". It reaches five words, and stops at words such as "but" and "why", so "I don't know
   why I'm sad" is still about being sad. A new "I'm" or "estoy" ends it too: "I'm not mad I'm sad".
   "Couldn't be happier" and "no puedo estar más feliz" count as very happy.
3. **Nothing is better than the opposite.** Once a sentence has a "not", "nobody", "without", "I wish",
   "used to" or "want to be" in it, no pleasant word is shown after that, however far away. Only
   a comma, a full stop, "but" or "now" ends this. Quotes, brackets and "..." do not. So "I'm not sad I'm happy" finds nothing without its comma.
   Words such as "barely", "would be", "antes" and "me cuesta" do the same. Beside dying, not existing or not
   waking up, no pleasant word is shown at all, wherever it stands: "I'd be at peace if I died".
4. **Each thing takes a turn.** "Good but also nervous" shows both, however many words "good" finds.
5. **The body brings the body.** "My stomach feels tight" finds the tight stomach first and what else
   is felt there after it. It adds no feeling.
6. **At most eight results, and none when nothing fits.** One common word shared with a definition is
   not enough for a sentence.

Capitals and accents do not matter. Endings that change nothing do not either:
"cansada" and "cansados". Endings that say who, or that turn it around, do: "me quiero ir" is not "me
quiere", and "I don't want pizza" is not "not wanted".

To add a word, put it in `also`, closest first. To add something people say, put it in `phrases.ts`:

- Leave a word out of `also` if it has an everyday use of its own. "Back", "lost" and "close" are listed
  only inside phrases, or "I lost my keys" would find Confused.
- A phrase has to match as it stands, in order. Words such as "really", "the" and "muy" may come
  between, so do not count on them: "la quiero" is read as "quiero".
- One that starts with "not", "don't", "no" or "sin" also matches a few words later. Write "not happy" once.
- Give it more than one reading unless only one is possible, and say nothing about the cause.

The search knows words, and it cannot know a story. "She remembered how I take my tea" finds nothing, and
the page then suggests another word or a note.

### How well it does

An independent test in December 2026 used 240 new sentences, written before anyone involved in it had seen the
word lists, and nothing was changed to suit them. Of 109 about feelings in each language:

| | Strong | Partly useful | Wrong | Nothing found |
|---|---|---|---|---|
| English | 60 | 10 | 2 | 37 |
| Spanish | 54 | 16 | 0 | 39 |

All 22 that were not about feelings found nothing, as they should. One person judged the results, and not a native
speaker of Spanish.

What it does not do:

- **Misspellings.** "Anxios" and "anciedad" find nothing. This is the largest gap.
- **Slang** that is not listed, most of all in Spanish.
- **Opposites without a word such as "not".** "Unable to relax", "I was happy yesterday" and "era feliz" can still
  show a pleasant word.
- **The other language.** It searches only the language the app is in.
- **A last word that is short.** It is read as the start of a longer one while someone types, so "off" finds
  Hurt, through "offended".

## Change something

| You want to | Do this |
|---|---|
| Reword a name or definition | Edit it. Keep the meaning: saved check-ins show the new words |
| Move a feeling to another family | Change `family`. Never the id |
| Help a sentence find a word | Add to `also` or `phrases.ts`, as above |
| Add a feeling | Add it with a new id. Add the id to `savedForever.test.ts` |
| Remove a feeling | Do not delete it. People have saved it. Ask first |
| Reuse an id | Never |

An id such as `disgust.ashamed` can sit under Shame. The id is only the name of the row.

Then run `npm test`. It checks that ids are unique and none has gone, that both languages are
complete, that every suggestion exists and crosses families, that every phrase finds its readings, and that each word fits on the wheel. A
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
- **Spanish phrases** mix words from Mexico, Spain and elsewhere, such as "qué oso", "no pegué ojo" and "me da pena",
  which means shame in some places and sorrow in others. Do they sound right, and is one missing?
- **Spanish names:** Susto is also a folk illness in parts of Latin America. Conmoción is also a concussion.
- **Jealous and envious** lead to Resentful. They may deserve a place of their own.
- **Sensations that can be medical:** tight chest (also found by "chest pain"), racing heart, shallow breathing, numb body.
- **Which feelings are suggested beside a sensation, and which readings a phrase has** (`phrases.ts`).
- **Phrases close to not being safe:** "hate myself", "can't keep going", "what is the point" and "no puedo más"
  find everyday words such as Ashamed, Overwhelmed and Hopeless. "I want to disappear", "I can't go on", "quiero
  desaparecer" and "better without me" find nothing, and do not show the safety message. Should they?
  `safety-message.md` lists more.
