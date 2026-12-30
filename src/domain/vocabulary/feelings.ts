// Every feeling the app can name, in English and Spanish. docs/vocabulary.md says how to change it.
//
// Saved check-ins hold these ids. Reword a name or a meaning freely, and move a feeling to another
// family, but never change or reuse an id. That is why `disgust.ashamed` is filed under shame: the
// id is only a name for the row, and `family` says where it lives today.
//
// Spanish uses nouns ("Gratitud", not "Agradecido"), so a word reads the same for every person.

export type Words = { en: string; es: string };

export type Family = {
  id: string;
  name: Words;
  /** What it is like, for someone who does not have a word yet. */
  meaning: Words;
  /** Everyday words for the whole family, separated by commas. */
  also: Words;
  /** OKLCH hue. Neighbors on the wheel are neighbors here, so the colors run all the way round. */
  hue: number;
};

export type Feeling = {
  id: string;
  family: string;
  name: Words;
  meaning: Words;
  /** Other words a person might search for, separated by commas. */
  also?: Words;
};

/** Clockwise from the top of the wheel. */
export const FAMILIES: readonly Family[] = [
  { id: 'joy', hue: 75, name: { en: 'Joy', es: 'Alegría' }, meaning: { en: 'Something feels good.', es: 'Algo se siente bien.' }, also: { en: 'happy, good, glad, great', es: 'feliz, alegre, bien, contento, contenta' } },
  { id: 'connection', hue: 48, name: { en: 'Connection', es: 'Conexión' }, meaning: { en: 'You feel close to someone, or cared for.', es: 'Te sientes cerca de alguien, o sientes que le importas.' }, also: { en: 'love, close to, being together', es: 'amor, cerca de alguien, estar juntos, estamos juntos, acompañado, acompañada' } },
  { id: 'anger', hue: 22, name: { en: 'Anger', es: 'Enojo' }, meaning: { en: 'Something feels wrong, unfair or in your way.', es: 'Algo te molesta, te parece injusto o te estorba.' }, also: { en: 'angry, mad, upset', es: 'enojado, enojada, molesto, molesta, rabia' } },
  { id: 'surprise', hue: 350, name: { en: 'Surprise', es: 'Sorpresa' }, meaning: { en: 'Something is unexpected, unclear or hard to decide.', es: 'Algo es inesperado, confuso o difícil de decidir.' }, also: { en: 'surprised, unsure', es: 'sorprendido, sorprendida' } },
  { id: 'shame', hue: 322, name: { en: 'Shame', es: 'Vergüenza' }, meaning: { en: 'You feel bad about yourself or how you were seen.', es: 'Te sientes mal contigo o por cómo te vieron.' }, also: { en: 'ashamed, bad about myself', es: 'avergonzado, avergonzada, pena' } },
  { id: 'fear', hue: 295, name: { en: 'Fear', es: 'Miedo' }, meaning: { en: 'Something feels unsafe or uncertain.', es: 'Algo se siente inseguro o incierto.' }, also: { en: 'afraid, scared, anxious, unsafe', es: 'asustado, asustada, temor' } },
  { id: 'low', hue: 264, name: { en: 'Low energy', es: 'Poca energía' }, meaning: { en: "You're running low, or you can't settle or take an interest.", es: 'Te queda poca energía, o nada te interesa ni te calma.' }, also: { en: 'tired, no energy, empty, flat', es: 'cansado, cansada, sin energía, vacío, vacía' } },
  { id: 'sadness', hue: 232, name: { en: 'Sadness', es: 'Tristeza' }, meaning: { en: 'Something hurts, is missing or is over.', es: 'Algo duele, falta o se terminó.' }, also: { en: 'sad, unhappy, upset, feeling down, crying, not happy, not okay, not ok, not good, not great, not fine, not well', es: 'triste, mal, fatal, llorar, ganas de llorar, no bien, no feliz, no contento, no contenta' } },
  { id: 'disgust', hue: 165, name: { en: 'Disgust', es: 'Asco' }, meaning: { en: 'You want to get away from something.', es: 'Quieres alejarte de algo.' }, also: { en: 'gross, disgusted, put off', es: 'repugnante, rechazo' } },
  { id: 'calm', hue: 118, name: { en: 'Calm', es: 'Calma' }, meaning: { en: 'Things feel settled, or simply all right.', es: 'Todo está tranquilo, o simplemente bien.' }, also: { en: 'fine, okay, ok, alright, at ease', es: 'bien, en paz, a gusto' } },
];

/** How many feelings of each family the wheel shows before a family is opened. They come first below. */
export const FAMILIAR = 3;

export const FEELINGS: readonly Feeling[] = [
  // Joy
  { id: 'joy.grateful', family: 'joy', name: { en: 'Grateful', es: 'Gratitud' }, meaning: { en: "You're thankful for someone or something.", es: 'Agradeces lo que tienes o lo que alguien hizo por ti.' }, also: { en: 'thankful, lucky, blessed, gratitude', es: 'agradecido, agradecida, suerte' } },
  { id: 'joy.excited', family: 'joy', name: { en: 'Excited', es: 'Entusiasmo' }, meaning: { en: "You can't wait for something, or you're full of energy about it.", es: 'Tienes muchas ganas de algo, o te llena de energía.' }, also: { en: 'thrilled, eager, pumped, looking forward', es: 'emoción, emocionado, emocionada, lleno de ganas, llena de ganas' } },
  { id: 'joy.playful', family: 'joy', name: { en: 'Playful', es: 'Diversión' }, meaning: { en: 'You feel like joking, playing or having fun.', es: 'Tienes ganas de bromear, jugar o divertirte.' }, also: { en: 'silly, fun, amused, funny', es: 'broma, risa, juego, gracioso' } },
  { id: 'joy.proud', family: 'joy', name: { en: 'Proud', es: 'Orgullo' }, meaning: { en: 'You feel good about something you or someone close to you did.', es: 'Te alegra algo que lograste tú o alguien cercano.' }, also: { en: 'accomplished, achievement, pride', es: 'logro, orgulloso, orgullosa' } },
  { id: 'joy.hopeful', family: 'joy', name: { en: 'Hopeful', es: 'Esperanza' }, meaning: { en: 'You think things could turn out well.', es: 'Piensas que las cosas pueden salir bien.' }, also: { en: 'optimistic, positive, encouraged', es: 'optimismo, optimista, ánimo, esperanzado, esperanzada' } },
  { id: 'joy.confident', family: 'joy', name: { en: 'Confident', es: 'Seguridad' }, meaning: { en: 'You trust that you can handle this.', es: 'Confías en que puedes con esto.' }, also: { en: 'sure, capable, strong, self-assured', es: 'confianza, seguro, segura, capaz, me siento fuerte, soy fuerte' } },
  { id: 'joy.curious', family: 'joy', name: { en: 'Curious', es: 'Curiosidad' }, meaning: { en: 'You want to know more about something.', es: 'Quieres saber más sobre algo.' }, also: { en: 'interested, wondering, fascinated', es: 'interés, interesado, interesada, curioso, curiosa' } },
  { id: 'joy.inspired', family: 'joy', name: { en: 'Inspired', es: 'Inspiración' }, meaning: { en: 'Something makes you want to create, try or change something.', es: 'Algo te da ganas de crear, intentar o cambiar algo.' }, also: { en: 'motivated, creative, energized', es: 'motivación, creativo, creativa' } },
  { id: 'joy.satisfied', family: 'joy', name: { en: 'Satisfied', es: 'Satisfacción' }, meaning: { en: "You're pleased with how something turned out.", es: 'Te gusta cómo salió algo.' }, also: { en: 'fulfilled, pleased, happy with, joy, happy', es: 'contento con, cumplido, feliz, satisfecho, satisfecha' } },

  // Connection
  { id: 'connection.loved', family: 'connection', name: { en: 'Loved', es: 'Cariño' }, meaning: { en: 'You can tell that someone cares deeply about you.', es: 'Notas que alguien te quiere mucho.' }, also: { en: 'love, cared for, cherished, adored', es: 'amor, amado, amada, querido, querida' } },
  { id: 'connection.close', family: 'connection', name: { en: 'Connected', es: 'Cercanía' }, meaning: { en: 'It feels warm and easy between you and someone.', es: 'Te sientes bien y en confianza con alguien.' }, also: { en: 'close to, being together, bonded, affectionate, warm toward', es: 'cerca de alguien, estar juntos, estamos juntos, unión, afecto' } },
  { id: 'connection.supported', family: 'connection', name: { en: 'Supported', es: 'Apoyo' }, meaning: { en: 'Someone is there for you, and you feel it.', es: 'Sabes que puedes contar con alguien.' }, also: { en: 'being helped, backed me up, not alone', es: 'con ayuda, respaldo, acompañado, acompañada' } },
  { id: 'connection.understood', family: 'connection', name: { en: 'Understood', es: 'Comprensión' }, meaning: { en: 'Someone gets what you mean or how you feel.', es: 'Alguien entiende lo que dices o lo que sientes.' }, also: { en: 'feel heard, feel seen, listened to', es: 'escuchado, escuchada, entendido, entendida' } },
  { id: 'connection.appreciated', family: 'connection', name: { en: 'Appreciated', es: 'Aprecio' }, meaning: { en: 'Someone noticed what you do and values it.', es: 'Alguien notó lo que haces y lo valora.' }, also: { en: 'valued, thanked, recognized, feel noticed', es: 'valorado, valorada, reconocido, reconocida' } },
  { id: 'connection.accepted', family: 'connection', name: { en: 'Accepted', es: 'Aceptación' }, meaning: { en: 'You can be yourself with someone.', es: 'Puedes ser tú con alguien.' }, also: { en: 'welcome, be myself, not judged', es: 'bienvenido, bienvenida, sin juicio' } },
  { id: 'connection.included', family: 'connection', name: { en: 'Included', es: 'Pertenencia' }, meaning: { en: 'You were invited in, or you feel you belong.', es: 'Te tomaron en cuenta, o sientes que perteneces.' }, also: { en: 'belong, belonging, part of the group', es: 'incluido, incluida, parte del grupo' } },

  // Anger
  { id: 'anger.frustrated', family: 'anger', name: { en: 'Frustrated', es: 'Frustración' }, meaning: { en: 'Something keeps getting in the way of what you want.', es: 'Algo no te deja lograr lo que quieres.' }, also: { en: 'stuck, blocked, fed up, frustration', es: 'atascado, atascada, harto, harta, frustrado, frustrada' } },
  { id: 'anger.annoyed', family: 'anger', name: { en: 'Irritated', es: 'Fastidio' }, meaning: { en: 'Something is getting on your nerves.', es: 'Algo te está molestando.' }, also: { en: 'annoyed, bothered, irritable, grumpy, cranky, anger, angry', es: 'molestia, molesto, molesta, irritado, irritada, enojado, enojada, fastidiado' } },
  { id: 'anger.resentful', family: 'anger', name: { en: 'Resentful', es: 'Rencor' }, meaning: { en: "You're still upset about something that felt unfair.", es: 'Te sigue molestando algo que te pareció injusto.' }, also: { en: 'bitter, grudge, unfair, envious, jealous', es: 'resentimiento, injusto, envidia, celos, rencoroso, resentido, resentida' } },
  { id: 'anger.impatient', family: 'anger', name: { en: 'Impatient', es: 'Impaciencia' }, meaning: { en: "You want something to happen sooner than it's happening.", es: 'Quieres que algo pase más rápido.' }, also: { en: 'rushed, waiting, hurry', es: 'prisa, espera, esperando, apuro, impaciente' } },
  { id: 'anger.defensive', family: 'anger', name: { en: 'Defensive', es: 'A la defensiva' }, meaning: { en: 'You feel blamed or criticized and want to protect yourself.', es: 'Sientes que te culpan o critican y quieres protegerte.' }, also: { en: 'attacked, criticized, blamed, guarded', es: 'crítica, me echan la culpa, atacado, atacada' } },
  { id: 'anger.betrayed', family: 'anger', name: { en: 'Betrayed', es: 'Traición' }, meaning: { en: 'Someone you trusted let you down badly.', es: 'Te falló alguien en quien confiabas.' }, also: { en: 'let down, lied to, cheated, broken trust', es: 'mentira, engaño, engañado, engañada, traicionado, traicionada' } },
  { id: 'anger.enraged', family: 'anger', name: { en: 'Furious', es: 'Furia' }, meaning: { en: "You're so angry it's hard to hold it in.", es: 'El enojo es tan fuerte que cuesta contenerlo.' }, also: { en: 'enraged, rage, mad, livid', es: 'rabia, ira, furioso, furiosa, enojado, enojada' } },

  // Surprise
  { id: 'surprise.confused', family: 'surprise', name: { en: 'Confused', es: 'Confusión' }, meaning: { en: "You can't make sense of what's happening.", es: 'No logras entender lo que pasa.' }, also: { en: "feel lost, i am lost, puzzled, i don't understand, confusing, unclear, mixed up, confusion", es: 'siento perdido, siento perdida, estoy perdido, estoy perdida, no entiendo, confundido, confundida' } },
  { id: 'surprise.amazed', family: 'surprise', name: { en: 'Amazed', es: 'Asombro' }, meaning: { en: 'Something is better or bigger than you expected.', es: 'Algo es mejor o más grande de lo que esperabas.' }, also: { en: 'awe, sense of wonder, wow, impressed, surprised', es: 'maravilla, impresionado, impresionada, sorpresa, sorprendido, sorprendida' } },
  { id: 'surprise.conflicted', family: 'surprise', name: { en: 'Conflicted', es: 'Contradicción' }, meaning: { en: 'You feel two different things about the same thing.', es: 'Sientes dos cosas distintas sobre lo mismo.' }, also: { en: 'mixed feelings, ambivalent, both at once', es: 'sentimientos encontrados, ambivalencia' } },
  { id: 'surprise.shocked', family: 'surprise', name: { en: 'Shocked', es: 'Conmoción' }, meaning: { en: "Something happened suddenly and you haven't caught up with it.", es: 'Algo pasó de golpe y todavía no lo asimilas.' }, also: { en: 'stunned, startled, disbelief, surprised', es: 'impacto, impactado, impactada, no lo creo, sorpresa, sorprendido, sorprendida' } },
  { id: 'surprise.torn', family: 'surprise', name: { en: 'Torn', es: 'Indecisión' }, meaning: { en: "You're pulled between two choices.", es: 'No logras elegir entre dos opciones.' }, also: { en: 'undecided, hard decision, hard to choose', es: 'decisión, elegir, duda, indeciso, indecisa' } },
  { id: 'surprise.hesitant', family: 'surprise', name: { en: 'Hesitant', es: 'Duda' }, meaning: { en: "You're not ready to go ahead yet.", es: 'Algo te frena antes de dar el paso.' }, also: { en: 'reluctant, holding back, doubt, unsure', es: 'cautela, freno, reserva' } },

  // Shame
  { id: 'shame.embarrassed', family: 'shame', name: { en: 'Embarrassed', es: 'Bochorno' }, meaning: { en: 'Something awkward happened and you wish no one had seen it.', es: 'Pasó algo incómodo y quisieras que nadie lo hubiera visto.' }, also: { en: 'awkward, humiliated, self-conscious, cringe', es: 'pena, incómodo, incómoda, ridículo' } },
  { id: 'shame.guilty', family: 'shame', name: { en: 'Guilty', es: 'Culpa' }, meaning: { en: "You feel bad about something you did or didn't do.", es: 'Te sientes mal por algo que hiciste o no hiciste.' }, also: { en: 'regret, sorry, remorse, my fault', es: 'arrepentimiento, remordimiento, perdón, culpable' } },
  { id: 'disgust.ashamed', family: 'shame', name: { en: 'Ashamed', es: 'Vergüenza de mí' }, meaning: { en: 'It feels like something is wrong with you, and you want to hide.', es: 'Sientes que hay algo malo en ti y quieres esconderte.' }, also: { en: 'shame, wanting to hide, worthless', es: 'esconderme, avergonzado, avergonzada' } },
  { id: 'fear.insecure', family: 'shame', name: { en: 'Insecure', es: 'Inseguridad' }, meaning: { en: "You're unsure of yourself or worried about how others see you.", es: 'Dudas de ti o te preocupa cómo te ven.' }, also: { en: 'self-doubt, self-conscious, compare myself', es: 'dudo de mí, comparación, inseguro, insegura' } },
  { id: 'shame.inadequate', family: 'shame', name: { en: 'Inadequate', es: 'No ser suficiente' }, meaning: { en: "You feel like you aren't good enough for something.", es: 'Sientes que no eres suficiente para algo.' }, also: { en: 'not enough, not good enough, failure, inferior', es: 'fracaso, menos que' } },

  // Fear
  { id: 'fear.anxious', family: 'fear', name: { en: 'Anxious', es: 'Ansiedad' }, meaning: { en: "You're on edge, even if you can't say why.", es: 'Algo en ti está en alerta, aunque no sepas por qué.' }, also: { en: "on edge, uneasy, tense, panic, stressed, anxiety, can't sleep, racing thoughts, nervous, worried", es: 'inquietud, tensión, estrés, pánico, ansioso, ansiosa, angustia, estresado, estresada, no puedo dormir, nervioso, nerviosa, preocupado, preocupada' } },
  { id: 'fear.worried', family: 'fear', name: { en: 'Worried', es: 'Preocupación' }, meaning: { en: 'You keep thinking about what could go wrong.', es: 'No dejas de pensar en lo que podría salir mal.' }, also: { en: 'concerned, overthinking, what if, worry, nervous, anxious', es: 'darle vueltas, preocupado, preocupada, nervioso, nerviosa, ansioso, ansiosa' } },
  { id: 'fear.overwhelmed', family: 'fear', name: { en: 'Overwhelmed', es: 'Agobio' }, meaning: { en: 'It feels like more than you can handle right now.', es: 'Sientes que es más de lo que puedes manejar ahora.' }, also: { en: 'too much, stressed, swamped, pressure, everything is too much, stress', es: 'demasiado, estrés, abrumado, abrumada, presión, agobiado, agobiada, estresado, estresada, es demasiado, todo es demasiado, estrés' } },
  { id: 'fear.nervous', family: 'fear', name: { en: 'Nervous', es: 'Nervios' }, meaning: { en: "Something is coming up, and you can't relax until it's over.", es: 'Se acerca algo y no logras relajarte hasta que pase.' }, also: { en: 'jittery, butterflies, apprehensive, nerves, anxious, worried', es: 'nervioso, nerviosa, mariposas, ansioso, ansiosa' } },
  { id: 'fear.scared', family: 'fear', name: { en: 'Scared', es: 'Susto' }, meaning: { en: 'Something feels dangerous right now.', es: 'Algo se siente peligroso en este momento.' }, also: { en: 'afraid, frightened, terrified, unsafe, fear, scary', es: 'terror, asustado, asustada, peligro, miedo, susto' } },
  { id: 'fear.uncertain', family: 'fear', name: { en: 'Uncertain', es: 'Incertidumbre' }, meaning: { en: "You don't know what will happen, and it bothers you.", es: 'No sabes qué va a pasar y eso te inquieta.' }, also: { en: 'unsure, unknown, waiting to hear', es: 'no sé qué va a pasar, a la espera, desconocido' } },
  { id: 'fear.vulnerable', family: 'fear', name: { en: 'Vulnerable', es: 'Vulnerabilidad' }, meaning: { en: 'You feel exposed, like you could easily be hurt.', es: 'Te sientes sin protección, como si algo pudiera lastimarte.' }, also: { en: 'exposed, fragile, sensitive', es: 'fragilidad, expuesto, expuesta, sensible' } },
  { id: 'fear.helpless', family: 'fear', name: { en: 'Helpless', es: 'Impotencia' }, meaning: { en: "It feels like nothing you do will change this.", es: 'Sientes que no puedes hacer nada para cambiarlo.' }, also: { en: 'powerless, trapped, no control', es: 'sin control, sin salida, atrapado, atrapada, impotente' } },

  // Low energy
  { id: 'low.drained', family: 'low', name: { en: 'Drained', es: 'Desgaste' }, meaning: { en: 'Something took a lot out of you.', es: 'Algo te quitó mucha energía.' }, also: { en: 'worn out, burned out, feel spent, tired', es: 'agotado, agotada, sin fuerzas, cansado, cansada' } },
  { id: 'disgust.bored', family: 'low', name: { en: 'Bored', es: 'Aburrimiento' }, meaning: { en: "You're having trouble staying interested in what's happening.", es: 'Te cuesta interesarte en lo que está pasando.' }, also: { en: 'uninterested, dull, nothing to do, boredom, boring', es: 'aburrido, aburrida, me aburro, sin interés' } },
  { id: 'low.numb', family: 'low', name: { en: 'Numb', es: 'Sin sentir' }, meaning: { en: "You can't feel much of anything right now.", es: 'Ahora mismo casi no sientes nada.' }, also: { en: 'empty, blank, shut down, feeling nothing', es: 'vacío, vacía, apagado, apagada, no siento nada' } },
  { id: 'low.exhausted', family: 'low', name: { en: 'Exhausted', es: 'Agotamiento' }, meaning: { en: "You're so tired that everything takes effort.", es: 'El cansancio es tanto que todo cuesta.' }, also: { en: "tired, tiring, sleepy, fatigued, can't sleep, no sleep", es: 'cansancio, cansado, cansada, sueño, agotado, agotada, no puedo dormir' } },
  { id: 'low.unmotivated', family: 'low', name: { en: 'Unmotivated', es: 'Desgana' }, meaning: { en: "You can't find the push to start or keep going.", es: 'No encuentras ganas de empezar ni de seguir.' }, also: { en: 'lazy, stuck, procrastinating, no energy', es: 'sin ganas, flojera, pereza, desmotivado, desmotivada' } },
  { id: 'low.disconnected', family: 'low', name: { en: 'Disconnected', es: 'Desconexión' }, meaning: { en: 'You feel far away from people, or from yourself.', es: 'Te sientes lejos de la gente o de ti.' }, also: { en: 'distant, detached, feel far away, spaced out, lonely, alone', es: 'distancia, ausente, lejos de todos, desconectado, desconectada, sola, siento solo, estoy solo' } },
  { id: 'low.restless', family: 'low', name: { en: 'Restless', es: 'Inquietud' }, meaning: { en: "You can't settle, or you feel like you need to be doing something.", es: 'No logras calmarte, o sientes que debes hacer algo.' }, also: { en: 'fidgety, antsy, cannot relax, unsettled', es: 'inquieto, inquieta, no puedo parar' } },

  // Sadness
  { id: 'sadness.lonely', family: 'sadness', name: { en: 'Lonely', es: 'Soledad' }, meaning: { en: 'You miss having someone close, even if people are around.', es: 'Te falta alguien cerca, aunque haya gente alrededor.' }, also: { en: 'alone, isolated, left out, miss someone, loneliness', es: 'sola, siento solo, estoy solo, me quedé solo, aislado, aislada, extraño a alguien' } },
  { id: 'sadness.disappointed', family: 'sadness', name: { en: 'Disappointed', es: 'Decepción' }, meaning: { en: "Something didn't turn out the way you hoped.", es: 'Algo no salió como esperabas.' }, also: { en: 'let down, expected more', es: 'desilusión, esperaba más, decepcionado, decepcionada' } },
  { id: 'sadness.hurt', family: 'sadness', name: { en: 'Hurt', es: 'Dolor' }, meaning: { en: 'What someone said or did was painful.', es: 'Te dolió lo que alguien dijo o hizo.' }, also: { en: 'wounded, pain, offended, disappointed', es: 'herido, herida, lastimado, lastimada, decepcionado, decepcionada' } },
  { id: 'sadness.discouraged', family: 'sadness', name: { en: 'Discouraged', es: 'Desánimo' }, meaning: { en: "You've tried, and it feels like it isn't working.", es: 'Lo has intentado y sientes que no funciona.' }, also: { en: 'defeated, giving up, feeling down, disappointed, sad, depressed', es: 'desmotivado, desmotivada, rendirme, decepcionado, decepcionada, triste, desanimado, desanimada, deprimido, deprimida' } },
  { id: 'sadness.rejected', family: 'sadness', name: { en: 'Rejected', es: 'Rechazo' }, meaning: { en: 'It feels like you were left out or not wanted.', es: 'Sientes que te dejaron fuera o que no te quieren cerca.' }, also: { en: 'left out, excluded, unwanted, abandoned, ignored, lonely', es: 'excluido, excluida, abandono, rechazado, rechazada' } },
  { id: 'sadness.grieving', family: 'sadness', name: { en: 'Grieving', es: 'Duelo' }, meaning: { en: "You're missing someone or something you lost.", es: 'Extrañas a alguien o algo que perdiste.' }, also: { en: 'grief, loss, mourning, miss someone', es: 'pérdida, luto, extraño a alguien' } },
  { id: 'sadness.heartbroken', family: 'sadness', name: { en: 'Heartbroken', es: 'Corazón roto' }, meaning: { en: 'A love or a hope ended, and it hurts deeply.', es: 'Se terminó un amor o una ilusión y duele mucho.' }, also: { en: 'breakup, devastated, crushed', es: 'ruptura, destrozado, destrozada' } },
  { id: 'sadness.melancholy', family: 'sadness', name: { en: 'Melancholy', es: 'Melancolía' }, meaning: { en: 'A quiet sadness that stays with you.', es: 'Una tristeza tranquila que se queda contigo.' }, also: { en: 'feeling blue, wistful, nostalgic, gloomy, sad, depressed, unhappy, not happy', es: 'nostalgia, añoranza, triste, no feliz, deprimido, deprimida' } },
  { id: 'sadness.hopeless', family: 'sadness', name: { en: 'Hopeless', es: 'Desesperanza' }, meaning: { en: "It's hard to imagine things getting better.", es: 'Cuesta imaginar que las cosas mejoren.' }, also: { en: 'despair, no point, pointless', es: 'desesperación, todo sin sentido, desesperado, desesperada' } },

  // Disgust
  { id: 'disgust.repulsed', family: 'disgust', name: { en: 'Repulsed', es: 'Repulsión' }, meaning: { en: "Something is so unpleasant you don't want to be near it.", es: 'Algo es tan desagradable que no lo quieres cerca.' }, also: { en: 'grossed out, disgusted, makes me sick', es: 'asqueado, asqueada, desagradable, asco' } },
  { id: 'disgust.uncomfortable', family: 'disgust', name: { en: 'Uncomfortable', es: 'Incomodidad' }, meaning: { en: "Something doesn't sit right with you.", es: 'Algo no se siente bien, aunque no sepas decir qué.' }, also: { en: 'uneasy, feels off, not right, creepy', es: 'incómodo, incómoda, raro, no me gusta' } },
  { id: 'disgust.judgmental', family: 'disgust', name: { en: 'Disapproving', es: 'Desaprobación' }, meaning: { en: "You don't like what someone did and want distance from it.", es: 'No te gusta lo que alguien hizo y quieres distancia.' }, also: { en: 'judgmental, critical, contempt', es: 'crítica, desprecio, juzgar' } },

  // Calm
  { id: 'joy.peaceful', family: 'calm', name: { en: 'Peaceful', es: 'Paz' }, meaning: { en: 'Things feel quiet and nothing is pressing on you.', es: 'Hay tranquilidad y nada te apura.' }, also: { en: 'calm, relaxed, serene, quiet', es: 'calma, tranquilidad, relajado, relajada, tranquilo, tranquila' } },
  { id: 'calm.content', family: 'calm', name: { en: 'Content', es: 'Bienestar' }, meaning: { en: 'What you have right now is enough.', es: 'Lo que tienes ahora te basta.' }, also: { en: 'happy, have enough, fine, satisfied', es: 'contento, contenta, suficiente, feliz, alegre' } },
  { id: 'calm.relieved', family: 'calm', name: { en: 'Relieved', es: 'Alivio' }, meaning: { en: 'Something you were dreading is over or better than you feared.', es: 'Algo que temías ya pasó o no fue tan malo.' }, also: { en: 'phew, weight off, finally', es: 'por fin, peso menos, aliviado, aliviada' } },
  { id: 'calm.comfortable', family: 'calm', name: { en: 'Comfortable', es: 'A gusto' }, meaning: { en: 'You feel at ease where you are.', es: 'Te sientes bien donde estás.' }, also: { en: 'at ease, cozy, safe, settled', es: 'cómodo, cómoda, seguridad' } },
  { id: 'calm.present', family: 'calm', name: { en: 'Present', es: 'Presencia' }, meaning: { en: 'Your attention is here, not on what came before or comes next.', es: 'Tu atención está aquí, no en lo que pasó ni en lo que viene.' }, also: { en: 'grounded, focused, aware, clear headed', es: 'enfocado, enfocada, atención' } },
  { id: 'calm.okay', family: 'calm', name: { en: 'Okay', es: 'Normal' }, meaning: { en: 'Nothing stands out as good or bad.', es: 'Nada destaca como bueno ni malo.' }, also: { en: 'fine, ok, alright, neutral, meh, so-so', es: 'más o menos, regular, neutral, bien' } },
  { id: 'calm.indifferent', family: 'calm', name: { en: 'Indifferent', es: 'Indiferencia' }, meaning: { en: "You don't have strong feelings about this either way.", es: 'Te da igual una cosa u otra.' }, also: { en: "don't care, whatever, neutral", es: 'me da igual, no me importa, indiferente' } },
];
