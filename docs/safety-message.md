# The safety message

**Status: provisional. Not reviewed by a mental health or crisis professional.** The wording, the
trigger phrases and the choice to show it need that review before a public release.

## What it does

"I'm not sure" on the Check in tab, and "Change words" in a saved check-in, open a page with a search
field. When the text in that field matches one of the phrases below, the page shows one message under
the field. It appears as the person types and goes away when the text no longer matches.

While it shows:

- The search results are replaced by the full lists of feelings and body sensations, because a match for
  such a sentence could be painfully wrong.
- Every word can still be chosen. The button at the bottom stays as it was: "Write what you notice" before
  anything is chosen, then a way to save, or "Done" in a saved check-in. Nothing is blocked, and no answer or
  confirmation is asked for.
- Nothing is chosen, saved, labeled or counted because of it.

The same sentence is always in Settings, under About. The note field, the wheel and the journal search do not look
for these phrases, so what a person writes in a note never triggers it.

## What it says

| Language | Text |
|---|---|
| English | If you might hurt yourself or are in danger, contact your local emergency number or someone you trust. |
| Spanish | Si podrías hacerte daño o estás en peligro, llama al número de emergencias de tu zona o a alguien de confianza. |

![The message under the search field, in English and in Spanish.](images/safety-message.png)

It names no phone number or service, because the app does not know which country the person is in and does not ask.

## What triggers it

Capital letters and accents make no difference. Phrases in both languages are checked whatever language the
app is in. Except where a row says otherwise, a phrase can be anywhere in the text, as whole words.

| Group | Phrases |
|---|---|
| English | words starting with "suicid"; words starting with "self harm", "self-harm" or "selfharm"; "kill", "hurt", "harm", "cut" or "hang" (or the "-ing" form) followed by "myself"; "want to" or "wanna" followed by "die" or "be dead"; "better off dead" |
| English | "end my life", "ending my own life"; "end it all", "ending it all"; "take my life", "taking my own life"; "don't", "do not" or "no longer" followed by "want to" or "wanna" and "live", "be alive" or "exist" |
| Spanish | "matarme", "me quiero matar", "hacerme daño", "lastimarme", "cortarme", "ahorcarme", words starting with "autolesi", "quiero morir", "quiero morirme", "me quiero morir" |
| Spanish | "quitarme", "acabar con" or "terminar con" followed by "la vida" or "mi vida"; "no quiero" followed by "vivir", "seguir viviendo" or "existir"; "mejor muerto", "mejor muerta" |
| English, only at the end or before a comma, "and", "but", "so", "because" or "I" | "can't" or "cannot" followed by "wait to" and "die" or "be dead" |
| Spanish, with "me" in front | "me quisiera morir"; "me quiero", "me quisiera" or "me voy a" followed by "hacer daño", "ahorcar" or "quitar la vida" |
| Spanish, with "me" in front, only at the end or before punctuation | "me quiero", "me quisiera" or "me voy a" followed by "lastimar" or "cortar" |
| Spanish, with "me" in front | the same followed by "cortar" and "las venas", "la muñeca", "los brazos", "las piernas", "la piel", "el cuello" or "la garganta" |
| Spanish, not after "no", and not before "de risa", "por eso" or a word such as "estudiando" | "me quisiera matar", "me voy a matar" |
| Only when it is the whole text | "die", "dying", "morir", "morirme" |

## Known gaps

- It matches phrases and does not understand them. "I don't want to die" and "I cut myself shaving" show the
  message, and so does "me quiero cortar" until "el pelo" is typed after it. Misspellings, slang, other languages and indirect wording do not.
- It does not cover harm to someone else, abuse by someone else, or a medical emergency.
- The message not showing says nothing about whether a person is safe.

## How it is built

- `mayBeUrgent` in `src/domain/vocabulary/index.ts` holds the phrases as one regular expression.
- `src/features/checkin/WordFinder.tsx` shows the message.
- The text is `common.urgentHelp` in `src/i18n/locales/en/common.json` and `es/common.json`.

It runs on the device. The search text lives only in the memory of the open page. It is not stored, logged
or sent, and neither is the fact that the message was shown. `__tests__/WordFinder.test.tsx` and
`e2e/checkin.spec.ts` check this, and that a check-in can still be made. `__tests__/vocabulary.test.ts`
covers the phrases.

## Questions for the reviewer

- Is this the right message, and is "contact someone you trust" right for every case?
- Should it offer a way to find a crisis line, and how, without the app knowing the country?
- Which phrases are missing, and which should not be here? Please review the Spanish separately. These do
  not show the message today: "I want to disappear", "I can't go on", "better off without me", "quiero
  desaparecer", "mejor me muero", "estarían mejor sin mí", and talk of a method, such as "tirarme de un puente",
  "pegarme un tiro" or "colgarme".
- Should it look at notes too, or would that feel like being watched?
- Is showing the lists of feelings beneath the message helpful or harmful?
