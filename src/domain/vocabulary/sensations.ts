import type { Words } from './feelings';

// What a person can notice in the body. A sensation belongs to no feeling: the same racing heart
// comes with good news and with bad. `suggestions.ts` holds a few feelings to offer when someone
// starts from the body, and offering is all it does.

export const AREAS = [
  { id: 'face', name: { en: 'Face', es: 'Cara' } },
  { id: 'breath', name: { en: 'Throat and breath', es: 'Garganta y respiración' } },
  { id: 'chest', name: { en: 'Chest', es: 'Pecho' } },
  { id: 'stomach', name: { en: 'Stomach', es: 'Estómago' } },
  { id: 'arms', name: { en: 'Shoulders and hands', es: 'Hombros y manos' } },
  { id: 'body', name: { en: 'Whole body', es: 'Todo el cuerpo' } },
] as const satisfies readonly { id: string; name: Words }[];

export type AreaId = (typeof AREAS)[number]['id'];

export type Sensation = {
  id: string;
  area: AreaId;
  name: Words;
  meaning: Words;
  also?: Words;
  /**
   * Last part of the ids earlier versions saved for the same thing, so old check-ins count with new
   * ones. Only for a true synonym: Patterns says the person noticed this one.
   */
  before?: readonly string[];
};

/** With each part of the body together. Where each one stands on the wheel is in `suggestions.ts`. */
export const SENSATIONS: readonly Sensation[] = [
  { id: 'body.racing-heart', area: 'chest', name: { en: 'Racing heart', es: 'Corazón acelerado' }, meaning: { en: 'Your heart is beating fast or hard.', es: 'El corazón late rápido o fuerte.' }, also: { en: 'heart beating fast, heartbeat, pounding, palpitations, pulse', es: 'late rápido el corazón, latidos, palpitaciones, pulso' }, before: ['racing-heart', 'pounding-heart', 'quick-pulse'] },
  { id: 'body.tight-chest', area: 'chest', name: { en: 'Tight chest', es: 'Pecho apretado' }, meaning: { en: 'Your chest feels squeezed.', es: 'Sientes presión en el pecho.' }, also: { en: 'chest pressure, squeezed, chest hurts, chest pain', es: 'presión en el pecho, opresión en el pecho, duele el pecho' }, before: ['tight-chest'] },
  { id: 'body.heavy-chest', area: 'chest', name: { en: 'Heavy chest', es: 'Pecho pesado' }, meaning: { en: 'It feels like a weight is on your chest.', es: 'Sientes un peso sobre el pecho.' }, also: { en: 'weight on my chest', es: 'peso en el pecho' } },
  { id: 'body.warm-chest', area: 'chest', name: { en: 'Warm chest', es: 'Pecho cálido' }, meaning: { en: 'There is warmth in your chest.', es: 'Sientes calor en el pecho.' }, before: ['warm-chest'] },
  { id: 'body.empty-feeling', area: 'chest', name: { en: 'Empty feeling', es: 'Vacío' }, meaning: { en: 'Your chest or stomach feels hollow.', es: 'Sientes un hueco en el pecho o el estómago.' }, also: { en: 'hollow, void', es: 'hueco' }, before: ['hollow-chest', 'hollow-stomach'] },
  { id: 'body.tight-stomach', area: 'stomach', name: { en: 'Tight stomach', es: 'Estómago tenso' }, meaning: { en: 'Your stomach feels tense or in a knot.', es: 'Sientes tensión o un nudo en el estómago.' }, also: { en: 'knot, tight belly, tense belly, stomachache, stomach hurts, belly hurts', es: 'nudo en el estómago, estómago apretado, panza apretada, duele el estómago, duele la panza' }, before: ['tight-stomach', 'stomach-knot'] },
  { id: 'body.stomach-flutter', area: 'stomach', name: { en: 'Fluttery stomach', es: 'Mariposas' }, meaning: { en: 'You have butterflies in your stomach.', es: 'Sientes mariposas en el estómago.' }, also: { en: 'butterflies, stomach fluttering', es: 'cosquillas en el estómago, revoloteo' } },
  { id: 'body.queasy', area: 'stomach', name: { en: 'Queasy', es: 'Náuseas' }, meaning: { en: 'Your stomach feels upset.', es: 'Tienes el estómago revuelto.' }, also: { en: 'nausea, sick, nauseous, upset stomach, throw up', es: 'asco, estómago revuelto, vomitar' }, before: ['nauseous-stomach'] },
  { id: 'body.sinking-stomach', area: 'stomach', name: { en: 'Sinking stomach', es: 'Estómago encogido' }, meaning: { en: 'Your stomach feels like it dropped.', es: 'Sientes que el estómago se te encoge o se te cae.' }, also: { en: 'stomach dropped, pit in my stomach', es: 'hueco en el estómago, se me cayó el estómago' }, before: ['sinking-gut'] },
  { id: 'body.tense-shoulders', area: 'arms', name: { en: 'Tense shoulders', es: 'Hombros tensos' }, meaning: { en: 'Your shoulders or neck are tight or raised.', es: 'Tienes los hombros o el cuello tensos o levantados.' }, also: { en: 'stiff neck, neck hurts, shoulders hurt, tight shoulders, back hurts, back pain, stiff', es: 'cuello tenso, espalda tensa, duele el cuello, duele la espalda, duelen los hombros, rigidez' }, before: ['tense-shoulders'] },
  { id: 'body.clenched-fists', area: 'arms', name: { en: 'Clenched fists', es: 'Puños cerrados' }, meaning: { en: 'Your hands are gripping or closed tight.', es: 'Tienes las manos apretadas o cerradas.' }, also: { en: 'grip, fists', es: 'manos apretadas' }, before: ['tight-grip'] },
  { id: 'body.restless-hands', area: 'arms', name: { en: 'Restless hands', es: 'Manos inquietas' }, meaning: { en: 'Your hands keep moving, tapping or picking.', es: 'Las manos no paran de moverse o tocar algo.' }, also: { en: 'fidgeting, tapping', es: 'jugar con las manos' }, before: ['restless-hands'] },
  { id: 'body.cold-hands', area: 'arms', name: { en: 'Cold hands', es: 'Manos frías' }, meaning: { en: 'Your hands or feet feel cold.', es: 'Sientes frías las manos o los pies.' }, before: ['cold-hands'] },
  { id: 'body.trembling', area: 'body', name: { en: 'Trembling', es: 'Temblor' }, meaning: { en: 'Your hands, voice or body are shaking.', es: 'Te tiemblan las manos, la voz o el cuerpo.' }, also: { en: 'shaking, shaky, shaky voice', es: 'temblar, temblando, tiembla, tiemblan, voz temblorosa' }, before: ['trembling-hands', 'trembling-voice'] },
  { id: 'body.hard-to-sit-still', area: 'body', name: { en: 'Hard to sit still', es: 'No poder parar' }, meaning: { en: 'Your body wants to move.', es: 'El cuerpo te pide moverte.' }, also: { en: 'restless, pacing, fidgety, difficulty sitting still', es: 'inquieto, inquieta, moverme' }, before: ['restless-legs'] },
  { id: 'body.energized', area: 'body', name: { en: 'Full of energy', es: 'Con energía' }, meaning: { en: 'Your body feels awake and ready.', es: 'El cuerpo está despierto y con fuerza.' }, also: { en: 'buzzing, tingling, wide awake', es: 'tengo energía, lleno de energía, llena de energía, despierto, despierta, cosquilleo' } },
  { id: 'body.warmth', area: 'body', name: { en: 'Warm all over', es: 'Calor agradable' }, meaning: { en: 'A pleasant warmth in your body.', es: 'Un calor agradable en el cuerpo.' }, also: { en: 'warmth, cozy', es: 'siento calor, calor en el cuerpo, abrigo' } },
  { id: 'body.relaxed-muscles', area: 'body', name: { en: 'Relaxed muscles', es: 'Músculos sueltos' }, meaning: { en: 'Your body feels loose.', es: 'El cuerpo se siente suelto.' }, also: { en: 'loose, relaxed', es: 'relajado, relajada, suelto' }, before: ['loose-limbs'] },
  { id: 'body.still', area: 'body', name: { en: 'Feeling still', es: 'Quietud' }, meaning: { en: 'Your body is quiet and at rest.', es: 'El cuerpo está quieto y en descanso.' }, also: { en: 'stillness, at rest', es: 'descanso, reposo' } },
  { id: 'body.heavy-limbs', area: 'body', name: { en: 'Heavy arms or legs', es: 'Cuerpo pesado' }, meaning: { en: 'Moving takes more effort than usual.', es: 'Moverte cuesta más de lo normal.' }, also: { en: 'heavy limbs, heavy arms, heavy legs, body feels heavy, sluggish', es: 'brazos pesados, piernas pesadas, lento' }, before: ['heavy-limbs'] },
  { id: 'body.numb', area: 'body', name: { en: 'Numb body', es: 'Cuerpo entumecido' }, meaning: { en: 'You can barely feel part of your body.', es: 'Casi no sientes una parte del cuerpo.' }, also: { en: "can't feel my hands, can't feel my legs, can't feel my body", es: 'dormido, adormecido, no siento las manos, no siento las piernas, no siento el cuerpo' }, before: ['numb-body'] },
  { id: 'body.frozen', area: 'body', name: { en: 'Frozen in place', es: 'Cuerpo paralizado' }, meaning: { en: "It's hard to move or speak.", es: 'Cuesta moverte o hablar.' }, also: { en: "stuck in place, stiff, can't move", es: 'no puedo moverme, congelado, rígido' }, before: ['frozen-body'] },
  { id: 'body.sweating', area: 'body', name: { en: 'Sweating', es: 'Sudor' }, meaning: { en: 'Your palms or skin feel sweaty.', es: 'Te sudan las manos o la piel.' }, also: { en: 'sweaty palms, cold sweat', es: 'sudan las manos, sudan, sudando, sudar, sudor frío' }, before: ['cold-sweat'] },
  { id: 'body.chills', area: 'body', name: { en: 'Chills', es: 'Escalofríos' }, meaning: { en: 'A shiver or goosebumps.', es: 'Un escalofrío o la piel de gallina.' }, also: { en: 'shiver, goosebumps, cold', es: 'piel de gallina, frío' }, before: ['cold-rush'] },
  { id: 'body.warm-face', area: 'face', name: { en: 'Warm face', es: 'Cara caliente' }, meaning: { en: 'Your face or ears feel hot.', es: 'Sientes calor en la cara o las orejas.' }, also: { en: 'blushing, red face, flushed, hot face', es: 'sonrojo, cara roja, me puse rojo, me puse roja, rubor' }, before: ['hot-face', 'burning-cheeks'] },
  { id: 'body.watery-eyes', area: 'face', name: { en: 'Watery eyes', es: 'Ojos llorosos' }, meaning: { en: "You're crying, or close to it.", es: 'Lloras, o estás a punto.' }, also: { en: 'tears, crying, tearful', es: 'lágrimas, llanto, llorar, lloro, lloré, llorando' }, before: ['tearful-eyes'] },
  { id: 'body.heavy-eyes', area: 'face', name: { en: 'Heavy eyes', es: 'Ojos pesados' }, meaning: { en: "It's hard to keep your eyes open.", es: 'Cuesta mantener los ojos abiertos.' }, also: { en: 'sleepy, tired eyes', es: 'sueño, párpados' }, before: ['heavy-eyelids', 'heavy-eyes'] },
  { id: 'body.furrowed-brow', area: 'face', name: { en: 'Furrowed brow', es: 'Ceño fruncido' }, meaning: { en: 'Your forehead is tight.', es: 'Tienes la frente tensa.' }, also: { en: 'frowning, forehead, headache, head hurts, head pounding', es: 'frente, dolor de cabeza, duele la cabeza' }, before: ['furrowed-brow'] },
  { id: 'body.tight-jaw', area: 'face', name: { en: 'Tight jaw', es: 'Mandíbula tensa' }, meaning: { en: 'Your teeth or jaw are clenched.', es: 'Aprietas los dientes o la mandíbula.' }, also: { en: 'clenched, teeth, grinding', es: 'dientes, apretar' }, before: ['clenched-jaw'] },
  { id: 'body.tight-throat', area: 'breath', name: { en: 'Tight throat', es: 'Nudo en la garganta' }, meaning: { en: 'It feels like there is a lump in your throat.', es: 'Sientes un nudo en la garganta.' }, also: { en: 'lump, choked up', es: 'garganta cerrada' }, before: ['tight-throat'] },
  { id: 'body.shallow-breathing', area: 'breath', name: { en: 'Shallow breathing', es: 'Respiración corta' }, meaning: { en: 'Your breaths are short or quick.', es: 'Respiras corto o rápido.' }, also: { en: "short of breath, fast breathing, can't breathe, hard to breathe, out of breath", es: 'falta de aire, falta el aire, respiro rápido, no puedo respirar' }, before: ['shallow-breath', 'sharp-breath'] },
  { id: 'body.slow-breathing', area: 'breath', name: { en: 'Slow breathing', es: 'Respiración lenta' }, meaning: { en: 'Your breaths are long and slow.', es: 'Respiras largo y despacio.' }, also: { en: 'deep breaths, sigh', es: 'suspiro, respirar hondo' }, before: ['slow-breath'] },
];
