// Core emotion arrangement (left -> right around the half-arc).
// Hues flow continuously: yellow -> red -> pink -> purple -> blue -> green.
// Each core spans a 30deg slice of the 180deg arc.
// Hue is the OKLCH hue at the *center* of that slice;
// segments interpolate hue smoothly across the entire arc.

export type Symptom = { name: string; blurb: string };
export type Nuance = { name: string; blurb: string; symptoms: Symptom[] };
export type Emotion = { name: string; hue: number; blurb: string; children: Nuance[] };

export const EMOTIONS: Emotion[] = [
  {
    name: "Joy",
    hue: 75,
    blurb: "A bright, expansive feeling — pleasure, warmth, openness.",
    children: [
      {
        name: "Excited",
        blurb: "Energized anticipation — leaning forward into what's next.",
        symptoms: [
          { name: "Racing heart", blurb: "Pulse quick at the throat and chest." },
          { name: "Trembling hands", blurb: "Fine tremor in the fingers." },
          { name: "Electrified", blurb: "A tingling pull just under the skin." },
        ],
      },
      {
        name: "Grateful",
        blurb: "Warm acknowledgement — softened, full of room.",
        symptoms: [
          { name: "Warm chest", blurb: "Heat blooming behind the sternum." },
          { name: "Soft sigh", blurb: "Breath leaves long and slow." },
          { name: "Tearful eyes", blurb: "Heat behind the eyes, on the brink." },
        ],
      },
      {
        name: "Peaceful",
        blurb: "Still and unbothered — nothing pulling at you.",
        symptoms: [
          { name: "Slow breath", blurb: "Long, even cycles low in the belly." },
          { name: "Loose limbs", blurb: "Shoulders dropped, jaw unclenched." },
        ],
      },
      {
        name: "Playful",
        blurb: "Light, mischievous, easy to laugh.",
        symptoms: [
          { name: "Bouncy energy", blurb: "Restless in a buoyant way." },
          { name: "Smiling jaw", blurb: "Corners of the mouth pulled up at rest." },
        ],
      },
    ],
  },
  {
    name: "Anger",
    hue: 25,
    blurb: "Heat against a boundary — pushing back against what's wrong.",
    children: [
      {
        name: "Frustrated",
        blurb: "Blocked from something you want — pressure building.",
        symptoms: [
          { name: "Clenched jaw", blurb: "Teeth pressed, masseter tight." },
          { name: "Tense shoulders", blurb: "Trapezius pulled up toward ears." },
          { name: "Tight grip", blurb: "Fists or fingers gripping reflexively." },
        ],
      },
      {
        name: "Resentful",
        blurb: "Slow-burning anger held against someone.",
        symptoms: [
          { name: "Burning chest", blurb: "A low simmer behind the sternum." },
          { name: "Tight stomach", blurb: "Knot just above the navel." },
        ],
      },
      {
        name: "Enraged",
        blurb: "Fully ignited — heat at the surface, hard to contain.",
        symptoms: [
          { name: "Hot face", blurb: "Flush spreading across cheeks and ears." },
          { name: "Pounding heart", blurb: "Heavy beats you can feel in your neck." },
          { name: "Sharp breath", blurb: "Shallow, fast inhales high in the chest." },
        ],
      },
      {
        name: "Annoyed",
        blurb: "Low-grade friction — something is grating on you.",
        symptoms: [
          { name: "Furrowed brow", blurb: "Vertical line drawn between the eyebrows." },
          { name: "Restless hands", blurb: "Fingers fidgeting, tapping, picking." },
        ],
      },
    ],
  },
  {
    name: "Surprise",
    hue: 350,
    blurb: "A break in expectation — the world re-arranging mid-thought.",
    children: [
      {
        name: "Amazed",
        blurb: "Wonder — the moment stretches open.",
        symptoms: [
          { name: "Wide eyes", blurb: "Pupils blown, lids retracted." },
          { name: "Held breath", blurb: "Inhale paused at the top of the lungs." },
        ],
      },
      {
        name: "Shocked",
        blurb: "Sudden, unwelcome rearrangement of reality.",
        symptoms: [
          { name: "Frozen body", blurb: "Sudden stillness in every muscle." },
          { name: "Sharp inhale", blurb: "Quick, audible intake of breath." },
          { name: "Cold rush", blurb: "Cool wave down the arms and back." },
        ],
      },
      {
        name: "Confused",
        blurb: "Pieces don't fit — searching for the shape of it.",
        symptoms: [
          { name: "Furrowed brow", blurb: "Brows pulled together, gaze drifting." },
          { name: "Slow blink", blurb: "Long blinks while you re-orient." },
        ],
      },
    ],
  },
  {
    name: "Fear",
    hue: 295,
    blurb: "The body bracing against something it cannot yet name.",
    children: [
      {
        name: "Anxious",
        blurb: "Diffuse alarm — the body keyed up with nowhere to put it.",
        symptoms: [
          { name: "Shallow breath", blurb: "Air staying high in the chest." },
          { name: "Stomach knot", blurb: "A wrung-out feeling below the ribs." },
          { name: "Restless legs", blurb: "Constant low motion in the feet." },
        ],
      },
      {
        name: "Worried",
        blurb: "Future-oriented dread — looping over what might happen.",
        symptoms: [
          { name: "Tight chest", blurb: "Ribcage held narrow, breath shorter." },
          { name: "Clenched jaw", blurb: "Teeth meeting, often unnoticed." },
        ],
      },
      {
        name: "Scared",
        blurb: "Acute fear — the threat is here, now.",
        symptoms: [
          { name: "Cold sweat", blurb: "Damp, chilled skin at the palms and back." },
          { name: "Frozen body", blurb: "Held still as if movement would draw attention." },
          { name: "Quick pulse", blurb: "Heart counting itself out fast." },
        ],
      },
      {
        name: "Insecure",
        blurb: "Unsteady in yourself — exposed to a judgment you can feel.",
        symptoms: [
          { name: "Sinking gut", blurb: "Heaviness dropping low in the belly." },
          { name: "Trembling voice", blurb: "A waver you didn't ask for in your throat." },
        ],
      },
    ],
  },
  {
    name: "Sadness",
    hue: 235,
    blurb: "A pulling-in — grief, loss, the weight of what's missing.",
    children: [
      {
        name: "Lonely",
        blurb: "Cut off — the world feels at arm's length.",
        symptoms: [
          { name: "Hollow chest", blurb: "Empty pocket where warmth used to sit." },
          { name: "Heavy limbs", blurb: "Arms and legs reluctant to move." },
        ],
      },
      {
        name: "Disappointed",
        blurb: "The thing you hoped for did not arrive.",
        symptoms: [
          { name: "Sunken posture", blurb: "Shoulders rounding, chest collapsing." },
          { name: "Tight throat", blurb: "A held-back feeling at the larynx." },
        ],
      },
      {
        name: "Hopeless",
        blurb: "The path forward has gone dark.",
        symptoms: [
          { name: "Numb body", blurb: "Sensation muted, far away from yourself." },
          { name: "Cold hands", blurb: "Fingertips cool, blood drawn inward." },
          { name: "Slow breath", blurb: "Each inhale takes effort to start." },
        ],
      },
      {
        name: "Melancholy",
        blurb: "Soft, lingering sadness — almost tender.",
        symptoms: [
          { name: "Heavy eyelids", blurb: "A pull toward closing the eyes." },
          { name: "Slow heart", blurb: "A muffled, lower drum." },
        ],
      },
    ],
  },
  {
    name: "Disgust",
    hue: 155,
    blurb: "A turning-away — the body rejecting what's in front of it.",
    children: [
      {
        name: "Repulsed",
        blurb: "Visceral no — get this away from me.",
        symptoms: [
          { name: "Nauseous stomach", blurb: "Stomach turning, mouth watering wrong." },
          { name: "Tight throat", blurb: "Swallow held back, gag near the surface." },
        ],
      },
      {
        name: "Judgmental",
        blurb: "Cold appraisal — measuring and finding lacking.",
        symptoms: [
          { name: "Furrowed brow", blurb: "Eyes narrowed, brow flattened." },
          { name: "Cool posture", blurb: "Arms folding, body angling away." },
        ],
      },
      {
        name: "Ashamed",
        blurb: "Disgust turned inward — wanting to disappear.",
        symptoms: [
          { name: "Burning cheeks", blurb: "Heat rising up the face and ears." },
          { name: "Sunken head", blurb: "Chin dropping, gaze pulling to the floor." },
          { name: "Hollow stomach", blurb: "A pit low in the belly." },
        ],
      },
      {
        name: "Bored",
        blurb: "Faint disgust at the flatness of the moment.",
        symptoms: [
          { name: "Heavy eyes", blurb: "Lids drifting low, gaze unfocused." },
          { name: "Loose jaw", blurb: "Mouth slack, breath shallow and even." },
        ],
      },
    ],
  },
];
