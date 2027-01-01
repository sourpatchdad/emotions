# The store pages, a draft

**Status: a draft. Nathan approves it before it goes anywhere.** It has the text for the App Store and Google Play in both languages, the answers to their
questions about privacy, and what is still missing. `__tests__/storeListing.test.ts` checks the length of every field.

## Still to decide or to get

- [ ] The name on the store accounts, and a public email address
- [ ] The address of [the privacy policy](privacy-policy.md) and [the support page](support-page.md)
- [ ] A Google Play developer account, for a person or for a company
- [ ] The Spanish read by a native speaker, and the safety message reviewed by a professional
- [ ] The text about sharing: a picture on Android needs the build that has it

## App Store

### English

| Field | Limit | Text |
| --- | --- | --- |
| Name | 30 | Somatic Canvas |
| Subtitle | 30 | Name what you feel, privately |
| Promotional text | 170 | Turn the wheel, pick the words that fit, and save. Your check-ins stay on your phone. In English and Spanish. |
| Keywords | 100 | feelings,emotions,journal,mood,body,sensations,check-in,diary,wheel,private,bilingual,notes |

### Spanish

| Field | Limit | Text |
| --- | --- | --- |
| Name | 30 | Somatic Canvas |
| Subtitle | 30 | Nombra lo que sientes |
| Promotional text | 170 | Gira la rueda, elige las palabras que encajan y guarda. Tus registros se quedan en tu teléfono. En español y en inglés. |
| Keywords | 100 | emociones,sentimientos,diario,cuerpo,sensaciones,rueda,privado,notas,registro,bilingüe |

## Google Play

### English

| Field | Limit | Text |
| --- | --- | --- |
| Title | 30 | Somatic Canvas |
| Short description | 80 | Find words for what you feel and where you feel it. It stays on your phone. |

### Spanish

| Field | Limit | Text |
| --- | --- | --- |
| Title | 30 | Somatic Canvas |
| Short description | 80 | Encuentra palabras para lo que sientes. Todo se queda en tu teléfono. |

## Description, for both stores

The limit is 4000 characters in each.

### English description

Sometimes you don't know what you're feeling. Somatic Canvas gives you a place to start.

Turn the wheel and pick the words that fit, from 68 feelings and 32 body sensations. Hold a word to read what it means. Pick one, or several from any color. Add a note if you like, then save. It can take five seconds.

NOT SURE?
Describe it in your own words, read what each broad word is like, or start with your body. "I'm not sure yet" is an answer too.

READ IT BACK
Your journal holds every check-in. Search it, or narrow it to a feeling, a person or a place. Patterns shows a month on one page: the days, the feelings, and where in your body you felt them.

PRIVATE
Your check-ins stay on your device. There is no account, no ads and no analytics. Something leaves only when you share it or save a copy, or in a backup your device makes of itself.

SHARE ONLY WHAT YOU CHOOSE
Show one check-in or a few to someone you trust. You see exactly what will go before it goes, and notes, people and places stay out until you turn them on.

IN ENGLISH AND SPANISH
Every word and meaning is in both. Change the language in Settings.

Somatic Canvas is for noticing and naming. It does not diagnose, score or treat anything, and it does not replace professional care. It is not for emergencies. In the United States or Canada, call or text 988.

### Spanish description

A veces no sabes qué estás sintiendo. Somatic Canvas te da un lugar por donde empezar.

Gira la rueda y elige las palabras que encajan, entre 68 emociones y 32 sensaciones del cuerpo. Mantén el dedo en una palabra para leer qué significa. Elige una, o varias de cualquier color. Agrega una nota si quieres y guarda. Puede tomarte cinco segundos.

¿NO LO TIENES CLARO?
Descríbelo con tus propias palabras, lee cómo es cada palabra general o empieza por el cuerpo. "Todavía no lo sé" también es una respuesta.

VUELVE A LEERLO
Tu diario guarda todos tus registros. Busca en él, o quédate con una emoción, una persona o un lugar. Patrones muestra un mes en una página: los días, las emociones y en qué parte del cuerpo las sentiste.

PRIVADO
Tus registros se quedan en tu dispositivo. No hay cuenta, anuncios ni análisis de uso. Algo sale solo cuando lo compartes o guardas una copia, o en la copia de seguridad que tu dispositivo hace de sí mismo.

COMPARTE SOLO LO QUE ELIJAS
Muestra un registro o varios a alguien de confianza. Ves exactamente qué va a salir antes de enviarlo, y las notas, las personas y los lugares quedan fuera hasta que los actives.

EN ESPAÑOL Y EN INGLÉS
Cada palabra y su significado están en los dos idiomas. Cámbialo en Configuración.

Somatic Canvas sirve para notar y nombrar. No diagnostica, no puntúa ni trata nada, y no sustituye la atención profesional. No es para emergencias. En Estados Unidos, llama al 988 y marca 2.

## Apple's questions

| Question | Answer, and why |
| --- | --- |
| App privacy | "Data Not Collected". Nothing is sent to us, and nothing in the app sends anything to anyone else |
| Category | Health & Fitness, with Lifestyle second |
| Age rating | Answer yes where it asks about health or wellness topics. The safety message names a crisis line and describes nothing. Apple works out the age |
| Encryption | None beyond what the system has. `ITSAppUsesNonExemptEncryption` is already `false` in `app.json` |
| Sign-in for the reviewer | None. Say that there is no account, and that the reviewer can make a check-in at once |

## Google's questions

| Question | Answer, and why |
| --- | --- |
| Data safety | No data collected and none shared. For Google, collecting means [sending data off the device](https://developer.android.com/guide/topics/data/collect-share). What a person shares by choice is theirs to send |
| Health apps declaration | Required [for every app](https://support.google.com/googleplay/android-developer/answer/14738291), closed tests included. Mental and behavioral health is the nearest. Not a medical device, and not for research |
| Microphone | Speaking a note. It is turned into text on the device |
| Ads | None |
| Who it is for | 13 and older. Not made for children |
| Content rating | Answer the form as it is. The app holds only what a person writes, and nobody else sees it |
| Testing first | A personal account opened after November 13, 2023 needs [12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) |

Read each form again on the day. Both companies change them, and the answers here were written on January 1, 2027.

## Pictures

| Where | Size | How many |
| --- | --- | --- |
| iPhone, 6.9 inches | 1320 by 2868 | 1 to 10 |
| iPad, 13 inches | 2064 by 2752. Required, because the app also runs on an iPad | 1 to 10 |
| Android phone | 1080 by 1920 or taller, at most twice as tall as wide | 2 to 8 |
| Google Play, across the top | 1024 by 500 | 1 |
| Google Play, icon | 512 by 512 | 1 |

Use made-up check-ins only. A set made in a browser is good for choosing the screens. Apple wants to see the app itself, so take the final ones on a phone or a
simulator, and check [Apple's sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications) that day.
