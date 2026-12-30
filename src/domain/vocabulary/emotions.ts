// Core emotion arrangement, in order around the full 360deg wheel.
// Hues flow continuously: yellow -> red -> pink -> purple -> blue -> green.
// Each of the six cores spans a 60deg slice of the circle.
// Hue is the OKLCH hue at the *center* of that slice;
// segments interpolate hue smoothly around the whole wheel.
//
// Every node has a stable id: a dotted path of lowercase kebab slugs of the
// English names (core "joy", nuance "joy.excited", symptom
// "joy.excited.racing-heart"). Stored check-ins reference these ids, so never
// change an id when rewording a name. Translations live in emotions.es.ts.

export type Symptom = { id: string; name: string; blurb: string };
export type Nuance = { id: string; name: string; blurb: string; symptoms: Symptom[] };
export type Emotion = { id: string; name: string; hue: number; blurb: string; children: Nuance[] };

export const EMOTIONS: Emotion[] = [
  {
    id: "joy",
    name: "Joy",
    hue: 75,
    blurb: "A bright, expansive feeling, pleasure, warmth, openness.",
    children: [
      {
        id: "joy.excited",
        name: "Excited",
        blurb: "Energized anticipation, leaning forward into what's next.",
        symptoms: [
          { id: "joy.excited.racing-heart", name: "Racing heart", blurb: "Pulse quick at the throat and chest." },
          { id: "joy.excited.trembling-hands", name: "Trembling hands", blurb: "Fine tremor in the fingers." },
          { id: "joy.excited.electrified", name: "Electrified", blurb: "A tingling pull just under the skin." },
        ],
      },
      {
        id: "joy.grateful",
        name: "Grateful",
        blurb: "Warm acknowledgement, softened and full of room.",
        symptoms: [
          { id: "joy.grateful.warm-chest", name: "Warm chest", blurb: "Heat blooming behind the sternum." },
          { id: "joy.grateful.soft-sigh", name: "Soft sigh", blurb: "Breath leaves long and slow." },
          { id: "joy.grateful.tearful-eyes", name: "Tearful eyes", blurb: "Heat behind the eyes, on the brink." },
        ],
      },
      {
        id: "joy.peaceful",
        name: "Peaceful",
        blurb: "Still and unbothered, nothing pulling at you.",
        symptoms: [
          { id: "joy.peaceful.slow-breath", name: "Slow breath", blurb: "Long, even cycles low in the belly." },
          { id: "joy.peaceful.loose-limbs", name: "Loose limbs", blurb: "Shoulders dropped, jaw unclenched." },
        ],
      },
      {
        id: "joy.playful",
        name: "Playful",
        blurb: "Light, mischievous, easy to laugh.",
        symptoms: [
          { id: "joy.playful.bouncy-energy", name: "Bouncy energy", blurb: "Restless in a buoyant way." },
          { id: "joy.playful.smiling-jaw", name: "Smiling jaw", blurb: "Corners of the mouth pulled up at rest." },
        ],
      },
    ],
  },
  {
    id: "anger",
    name: "Anger",
    hue: 25,
    blurb: "Heat against a boundary, pushing back against what's wrong.",
    children: [
      {
        id: "anger.frustrated",
        name: "Frustrated",
        blurb: "Blocked from something you want, pressure building.",
        symptoms: [
          { id: "anger.frustrated.clenched-jaw", name: "Clenched jaw", blurb: "Teeth pressed, masseter tight." },
          { id: "anger.frustrated.tense-shoulders", name: "Tense shoulders", blurb: "Trapezius pulled up toward ears." },
          { id: "anger.frustrated.tight-grip", name: "Tight grip", blurb: "Fists or fingers gripping reflexively." },
        ],
      },
      {
        id: "anger.resentful",
        name: "Resentful",
        blurb: "Slow-burning anger held against someone.",
        symptoms: [
          { id: "anger.resentful.burning-chest", name: "Burning chest", blurb: "A low simmer behind the sternum." },
          { id: "anger.resentful.tight-stomach", name: "Tight stomach", blurb: "Knot just above the navel." },
        ],
      },
      {
        id: "anger.enraged",
        name: "Enraged",
        blurb: "Fully ignited, heat at the surface and hard to contain.",
        symptoms: [
          { id: "anger.enraged.hot-face", name: "Hot face", blurb: "Flush spreading across cheeks and ears." },
          { id: "anger.enraged.pounding-heart", name: "Pounding heart", blurb: "Heavy beats you can feel in your neck." },
          { id: "anger.enraged.sharp-breath", name: "Sharp breath", blurb: "Shallow, fast inhales high in the chest." },
        ],
      },
      {
        id: "anger.annoyed",
        name: "Annoyed",
        blurb: "Low-grade friction, something is grating on you.",
        symptoms: [
          { id: "anger.annoyed.furrowed-brow", name: "Furrowed brow", blurb: "Vertical line drawn between the eyebrows." },
          { id: "anger.annoyed.restless-hands", name: "Restless hands", blurb: "Fingers fidgeting, tapping, picking." },
        ],
      },
    ],
  },
  {
    id: "surprise",
    name: "Surprise",
    hue: 350,
    blurb: "A break in expectation, the world re-arranging mid-thought.",
    children: [
      {
        id: "surprise.amazed",
        name: "Amazed",
        blurb: "Wonder, the moment stretches open.",
        symptoms: [
          { id: "surprise.amazed.wide-eyes", name: "Wide eyes", blurb: "Pupils blown, lids retracted." },
          { id: "surprise.amazed.held-breath", name: "Held breath", blurb: "Inhale paused at the top of the lungs." },
        ],
      },
      {
        id: "surprise.shocked",
        name: "Shocked",
        blurb: "Sudden, unwelcome rearrangement of reality.",
        symptoms: [
          { id: "surprise.shocked.frozen-body", name: "Frozen body", blurb: "Sudden stillness in every muscle." },
          { id: "surprise.shocked.sharp-inhale", name: "Sharp inhale", blurb: "Quick, audible intake of breath." },
          { id: "surprise.shocked.cold-rush", name: "Cold rush", blurb: "Cool wave down the arms and back." },
        ],
      },
      {
        id: "surprise.confused",
        name: "Confused",
        blurb: "Pieces don't fit, searching for the shape of it.",
        symptoms: [
          { id: "surprise.confused.furrowed-brow", name: "Furrowed brow", blurb: "Brows pulled together, gaze drifting." },
          { id: "surprise.confused.slow-blink", name: "Slow blink", blurb: "Long blinks while you re-orient." },
        ],
      },
    ],
  },
  {
    id: "fear",
    name: "Fear",
    hue: 295,
    blurb: "The body bracing against something it cannot yet name.",
    children: [
      {
        id: "fear.anxious",
        name: "Anxious",
        blurb: "Diffuse alarm, the body keyed up with nowhere to put it.",
        symptoms: [
          { id: "fear.anxious.shallow-breath", name: "Shallow breath", blurb: "Air staying high in the chest." },
          { id: "fear.anxious.stomach-knot", name: "Stomach knot", blurb: "A wrung-out feeling below the ribs." },
          { id: "fear.anxious.restless-legs", name: "Restless legs", blurb: "Constant low motion in the feet." },
        ],
      },
      {
        id: "fear.worried",
        name: "Worried",
        blurb: "Future-oriented dread, looping over what might happen.",
        symptoms: [
          { id: "fear.worried.tight-chest", name: "Tight chest", blurb: "Ribcage held narrow, breath shorter." },
          { id: "fear.worried.clenched-jaw", name: "Clenched jaw", blurb: "Teeth meeting, often unnoticed." },
        ],
      },
      {
        id: "fear.scared",
        name: "Scared",
        blurb: "Acute fear. The threat is here, now.",
        symptoms: [
          { id: "fear.scared.cold-sweat", name: "Cold sweat", blurb: "Damp, chilled skin at the palms and back." },
          { id: "fear.scared.frozen-body", name: "Frozen body", blurb: "Held still as if movement would draw attention." },
          { id: "fear.scared.quick-pulse", name: "Quick pulse", blurb: "Heart counting itself out fast." },
        ],
      },
      {
        id: "fear.insecure",
        name: "Insecure",
        blurb: "Unsteady in yourself, exposed to a judgment you can feel.",
        symptoms: [
          { id: "fear.insecure.sinking-gut", name: "Sinking gut", blurb: "Heaviness dropping low in the belly." },
          { id: "fear.insecure.trembling-voice", name: "Trembling voice", blurb: "A waver you didn't ask for in your throat." },
        ],
      },
    ],
  },
  {
    id: "sadness",
    name: "Sadness",
    hue: 235,
    blurb: "A pulling-in, grief, loss, the weight of what's missing.",
    children: [
      {
        id: "sadness.lonely",
        name: "Lonely",
        blurb: "Cut off, the world feels at arm's length.",
        symptoms: [
          { id: "sadness.lonely.hollow-chest", name: "Hollow chest", blurb: "Empty pocket where warmth used to sit." },
          { id: "sadness.lonely.heavy-limbs", name: "Heavy limbs", blurb: "Arms and legs reluctant to move." },
        ],
      },
      {
        id: "sadness.disappointed",
        name: "Disappointed",
        blurb: "The thing you hoped for did not arrive.",
        symptoms: [
          { id: "sadness.disappointed.sunken-posture", name: "Sunken posture", blurb: "Shoulders rounding, chest collapsing." },
          { id: "sadness.disappointed.tight-throat", name: "Tight throat", blurb: "A held-back feeling at the larynx." },
        ],
      },
      {
        id: "sadness.hopeless",
        name: "Hopeless",
        blurb: "The path forward has gone dark.",
        symptoms: [
          { id: "sadness.hopeless.numb-body", name: "Numb body", blurb: "Sensation muted, far away from yourself." },
          { id: "sadness.hopeless.cold-hands", name: "Cold hands", blurb: "Fingertips cool, blood drawn inward." },
          { id: "sadness.hopeless.slow-breath", name: "Slow breath", blurb: "Each inhale takes effort to start." },
        ],
      },
      {
        id: "sadness.melancholy",
        name: "Melancholy",
        blurb: "Soft, lingering sadness, almost tender.",
        symptoms: [
          { id: "sadness.melancholy.heavy-eyelids", name: "Heavy eyelids", blurb: "A pull toward closing the eyes." },
          { id: "sadness.melancholy.slow-heart", name: "Slow heart", blurb: "A muffled, lower drum." },
        ],
      },
    ],
  },
  {
    id: "disgust",
    name: "Disgust",
    hue: 155,
    blurb: "A turning-away, the body rejecting what's in front of it.",
    children: [
      {
        id: "disgust.repulsed",
        name: "Repulsed",
        blurb: "Visceral no, get this away from me.",
        symptoms: [
          { id: "disgust.repulsed.nauseous-stomach", name: "Nauseous stomach", blurb: "Stomach turning, mouth watering wrong." },
          { id: "disgust.repulsed.tight-throat", name: "Tight throat", blurb: "Swallow held back, gag near the surface." },
        ],
      },
      {
        id: "disgust.judgmental",
        name: "Judgmental",
        blurb: "Cold appraisal, measuring and finding lacking.",
        symptoms: [
          { id: "disgust.judgmental.furrowed-brow", name: "Furrowed brow", blurb: "Eyes narrowed, brow flattened." },
          { id: "disgust.judgmental.cool-posture", name: "Cool posture", blurb: "Arms folding, body angling away." },
        ],
      },
      {
        id: "disgust.ashamed",
        name: "Ashamed",
        blurb: "Disgust turned inward, wanting to disappear.",
        symptoms: [
          { id: "disgust.ashamed.burning-cheeks", name: "Burning cheeks", blurb: "Heat rising up the face and ears." },
          { id: "disgust.ashamed.sunken-head", name: "Sunken head", blurb: "Chin dropping, gaze pulling to the floor." },
          { id: "disgust.ashamed.hollow-stomach", name: "Hollow stomach", blurb: "A pit low in the belly." },
        ],
      },
      {
        id: "disgust.bored",
        name: "Bored",
        blurb: "Faint disgust at the flatness of the moment.",
        symptoms: [
          { id: "disgust.bored.heavy-eyes", name: "Heavy eyes", blurb: "Lids drifting low, gaze unfocused." },
          { id: "disgust.bored.loose-jaw", name: "Loose jaw", blurb: "Mouth slack, breath shallow and even." },
        ],
      },
    ],
  },
];
