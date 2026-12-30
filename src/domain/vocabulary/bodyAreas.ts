// Where in the body each signal sits. The wheel files a signal under one feeling, so "Clenched
// jaw" appears twice with two ids; here the last part of the id stands for the signal itself.
export const BODY_AREAS = [
  {
    id: 'head',
    signals: [
      'tearful-eyes', 'smiling-jaw', 'clenched-jaw', 'hot-face', 'furrowed-brow', 'wide-eyes', 'slow-blink',
      'heavy-eyelids', 'burning-cheeks', 'sunken-head', 'heavy-eyes', 'loose-jaw',
    ],
  },
  {
    id: 'breath',
    signals: [
      'soft-sigh', 'slow-breath', 'sharp-breath', 'held-breath', 'sharp-inhale', 'shallow-breath', 'trembling-voice',
      'tight-throat',
    ],
  },
  {
    id: 'chest',
    signals: [
      'racing-heart', 'warm-chest', 'burning-chest', 'pounding-heart', 'tight-chest', 'quick-pulse', 'hollow-chest',
      'slow-heart',
    ],
  },
  { id: 'stomach', signals: ['tight-stomach', 'stomach-knot', 'sinking-gut', 'nauseous-stomach', 'hollow-stomach'] },
  {
    id: 'limbs',
    signals: [
      'trembling-hands', 'loose-limbs', 'tense-shoulders', 'tight-grip', 'restless-hands', 'restless-legs',
      'heavy-limbs', 'cold-hands',
    ],
  },
  {
    id: 'whole',
    signals: [
      'electrified', 'bouncy-energy', 'frozen-body', 'cold-rush', 'cold-sweat', 'sunken-posture', 'numb-body',
      'cool-posture',
    ],
  },
] as const;

export type BodyAreaId = (typeof BODY_AREAS)[number]['id'];

const AREA_OF = new Map<string, BodyAreaId>(BODY_AREAS.flatMap((a) => a.signals.map((s) => [s, a.id] as const)));

/** "anger.frustrated.clenched-jaw" and "fear.worried.clenched-jaw" are both "clenched-jaw". */
export function signalOf(symptomId: string): string {
  return symptomId.slice(symptomId.lastIndexOf('.') + 1);
}

export function areaOf(symptomId: string): BodyAreaId | null {
  return AREA_OF.get(signalOf(symptomId)) ?? null;
}
