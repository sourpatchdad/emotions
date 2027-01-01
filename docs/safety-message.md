# The safety message

**Status: provisional. Not reviewed by a mental health or crisis professional.** The wording, the
trigger phrases and the choice to show it need that review before a public release.

## What it does

"I'm not sure" on the Check in tab, and "Change words" in a saved check-in, open a page with a search
field. When the text in that field matches one of the phrases below, the page shows one message under
the field. It appears as the person types and goes away when the text no longer matches. The field takes as much as a note does
(2,000 letters), and all of it is read. Until build 5 it stopped at 60 letters, so the end of a long sentence was not seen.

While it shows:

- The search results are replaced by the full lists of feelings and body sensations, because a match for
  such a sentence could be painfully wrong.
- Every word can still be chosen. The button at the bottom stays as it was: "Write what you notice" before
  anything is chosen, then a way to save, or "Done" in a saved check-in. Nothing is blocked, and no answer or
  confirmation is asked for.
- Nothing is chosen, saved, labeled or counted because of it.

The same message is always at the end of Settings. The note field, the wheel and the journal search do not look
for these phrases, so what a person writes in a note never triggers it.

## What it says

| Language | Text |
|---|---|
| English | If you might hurt yourself or are in danger, contact your local emergency number or someone you trust. |
| Spanish | Si podrías hacerte daño o estás en peligro, llama al número de emergencias de tu zona o a alguien de confianza. |

Under it, on its own line, with a button to call and one to text (`src/ui/UrgentHelp.tsx`):

| Language | Text |
|---|---|
| English | In the United States or Canada, call or text 988, day or night. |
| Spanish | En Estados Unidos, llama al 988 y marca 2, o envía AYUDA por mensaje al 988, de día o de noche. |

![The message under the search field, in English and in Spanish.](images/safety-message.png)

The app does not know which country the person is in and does not ask, so the line names the countries it is for. The
first sentence is for everyone else. Nathan asked for the number on December 30, 2026. It was checked that day against
[988 Lifeline](https://988lifeline.org/get-help/) for the United States, Spanish included, and
[9-8-8](https://988.ca/get-help/what-to-expect) for Canada, which answers in English and French. That is why the Spanish line
names only the United States. Look at both pages again before each public release.

The buttons open the phone's own dialer or messages with the number in it. The person makes the call. The app sends nothing
and keeps no trace that a button was pressed.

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

- It matches phrases and does not understand them. See the two lists below.
- Misspellings, slang, other languages and indirect wording do not show it. "Kill my self", with a space, does not.
- It does not cover harm to someone else, abuse by someone else, or a medical emergency.
- The message not showing says nothing about whether a person is safe.

## Phrases that do not show it, for the reviewer to decide

None of these shows the message today. They stay as they are until a qualified mental health professional has
reviewed the approach. None of them finds a pleasant word. Most find nothing, and the page then suggests
another word or a note.

| | English | Spanish |
|---|---|---|
| Wishing to be dead | "I wish I was dead", "I look forward to being dead", "kms" | "quisiera estar muerta", "mejor me muero" |
| Not waking up | "I don't want to wake up" | "quiero dormir y no despertar", "ojalá no despertara mañana" |
| Not being here | "I want to disappear", "I don't want to be here anymore" | "quiero desaparecer", "no quiero estar aquí" |
| Being a burden | "better off without me" | "estarían mejor sin mí", "soy una carga para todos" |
| No way on | "I can't go on", "no reason to live", "can't do this anymore" | "ya no puedo más", "sin fuerzas para seguir" |
| A method | "jump off a bridge" | "tirarme de un puente", "pegarme un tiro", "colgarme", "me corto" |

What adding them could cost: "I don't want to be here anymore" can be about a party, "no quiero estar aquí" about
a job, "I want to disappear" about embarrassment, and "ya no puedo más" and "can't do this anymore" are
everyday ways to say tired. "Colgarme" and "me corto" have ordinary uses too. A message that shows too often may be
passed over when it matters.

## Ordinary sentences that show it today

"I don't want to die", "I cut myself shaving", "I hurt myself at the gym", "watched Suicide Squad", "I want to die
laughing", "I could kill myself for forgetting", "me quiero morir de la risa", "me quiero morir de vergüenza",
"me voy a matar de hambre", "me voy a hacer daño en la espalda", and "me quiero cortar" until "el pelo" is typed
after it. It errs on the side of showing.

## How it is built

- `mayBeUrgent` in `src/domain/vocabulary/index.ts` holds the phrases as one regular expression.
- `src/features/checkin/WordFinder.tsx` shows the message.
- The texts are `common.urgentHelp` and `common.crisisLine` in `src/i18n/locales/en/common.json` and `es/common.json`.

It runs on the device. The search text lives only in the memory of the open page. It is not stored, logged
or sent, and neither is the fact that the message was shown. `__tests__/WordFinder.test.tsx` and
`e2e/checkin.spec.ts` check this, and that a check-in can still be made. `__tests__/vocabulary.test.ts`
covers the phrases.

## Questions for the reviewer

- Is this the right message, and is "contact someone you trust" right for every case?
- It now names 988 for the United States and Canada. Is the line right, and what should people in other countries see?
- Which phrases in the two lists above should change sides? Please review the Spanish separately, with
  `docs/spanish-review.md`.
- When one of those phrases finds nothing, is "No words match that. Try another, or save it as a note." all right to read?
- Should it look at notes too, or would that feel like being watched?
- Is showing the lists of feelings beneath the message helpful or harmful?
