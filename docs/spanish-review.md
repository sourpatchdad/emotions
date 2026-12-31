# Spanish review

**Status: not reviewed by a native speaker.** The Spanish was written with care and checked by rules, and no
one who grew up speaking it has read it all. This page lists what would gain most from that, in order. About an
hour covers the first three parts.

Two people have been found for it, one who grew up with the Spanish of Honduras and one, a counselor, with that of Mexico.

It is meant to sound natural in most countries, with "tú". Where a word is only used in one region, say so:
that is useful, not a mistake.

For each line, one of these is enough: "fine", "I would say…", "means something else in (country)", or
"could hurt or offend".

## 1. The safety message

> Si podrías hacerte daño o estás en peligro, llama al número de emergencias de tu zona o a alguien de confianza.

> En Estados Unidos, llama al 988 y marca 2, o envía AYUDA por mensaje al 988, de día o de noche.

- Is it clear and warm, and would you trust it?
- The phrases that show it are in `docs/safety-message.md`. Does any of them have an everyday meaning where you
  live? "Me voy a matar de hambre", "me quiero morir de vergüenza" and "me voy a hacer daño en la espalda" show it today.
- What would someone really say who was not safe? A mental health professional decides which are added.

## 2. Names and definitions that may not be the right word

| In the app | English | Question |
|---|---|---|
| Bochorno | Embarrassed | Natural, or only about heat? Would "Vergüenza" or "Pena" be clearer? |
| Vergüenza de mí | Ashamed | Does it read as shame about who you are? |
| Susto | Scared | A moment's fright, or being afraid? |
| Desgaste | Drained | Would you say this about yourself? |
| Desgana | Unmotivated | Understood everywhere? |
| Sin sentir | Numb | Does it stand on its own as a name? |
| Agobio | Overwhelmed | Natural outside Spain? |
| Contradicción | Conflicted | A feeling, or an argument? |
| No ser suficiente | Inadequate | Too harsh to pick? |
| Normal | Okay | Or "Más o menos", "Bien"? |
| Cariño | Loved | Being loved, or loving? |
| Diversión | Playful | A mood, or an event? |
| Bienestar, A gusto, Paz | Content, Comfortable, Peaceful | Are the three different enough? |
| Estómago encogido | Sinking stomach | Would you say it? |

The full list is in `src/domain/vocabulary/feelings.ts` and `sensations.ts`. An id never changes. A name can.

## 3. Phrases in the search with more than one meaning

The search reads these one way. Is it the right way where you live?

| Someone types | It finds |
|---|---|
| me da pena | Bochorno, Melancolía, Vergüenza de mí |
| me da cosa | Nervios, Preocupación, Incertidumbre |
| qué coraje | Furia, Frustración, Rencor |
| ya no puedo más | Agobio, Agotamiento, Impotencia, Desgaste |
| me siento raro | Confusión, Incomodidad, Incertidumbre |
| estoy de bajón | Tristeza, Desgaste, Desánimo, Melancolía |
| me vale, me da igual | Indiferencia, Sin sentir, Desgana |
| hasta la madre, hasta las narices | Frustración, Desgaste, Desánimo, Fastidio |
| qué oso, trágame tierra | Bochorno, Vergüenza de mí, Inseguridad |

Please also try ten sentences of your own in "No lo tengo claro", some with "no", "ya no", "sin", "antes" or
"ojalá". Write down any answer that says the opposite of what you meant. Those matter most.

## 4. Everyday words that are missing

An independent test of 109 Spanish sentences found nothing for 39. Slang was the weakest group. Known to be
missing: "enfadada", "enojadísima", "dolida", "agüitado", "depre", "flipando", and most misspellings. Which
others would you type first, and what do they mean?

## 5. The rest of the app

The texts are in `src/i18n/locales/es/`. Look for lines that sound translated, a "tú" that turns into "usted",
and words that change with the person's gender where a neutral one exists.
