// Feelings to offer someone who starts from a body sensation, as a place to look and nothing more.
//
// These are written by hand from everyday speech ("butterflies before a date", "a lump in my
// throat"). They are not measurements, and a sensation proves no feeling. Each list crosses
// families on purpose, so the app never answers a racing heart with fear alone. The person picks,
// or does not.
export const SUGGESTIONS: Readonly<Record<string, readonly string[]>> = {
  'body.racing-heart': ['joy.excited', 'fear.nervous', 'fear.anxious', 'anger.enraged', 'fear.scared'],
  'body.tight-chest': ['fear.anxious', 'fear.overwhelmed', 'fear.worried', 'sadness.hurt', 'anger.frustrated'],
  'body.heavy-chest': ['sadness.grieving', 'sadness.lonely', 'shame.guilty', 'sadness.discouraged', 'low.drained'],
  'body.warm-chest': ['connection.loved', 'joy.grateful', 'joy.proud', 'connection.close', 'calm.content'],
  'body.empty-feeling': ['sadness.lonely', 'low.numb', 'sadness.grieving', 'low.disconnected', 'sadness.hopeless'],
  'body.tight-stomach': ['fear.nervous', 'fear.worried', 'shame.guilty', 'anger.resentful', 'surprise.conflicted'],
  'body.stomach-flutter': ['joy.excited', 'fear.nervous', 'joy.hopeful', 'fear.uncertain', 'fear.vulnerable'],
  'body.queasy': ['disgust.repulsed', 'fear.anxious', 'disgust.uncomfortable', 'shame.guilty', 'surprise.shocked'],
  'body.sinking-stomach': ['sadness.disappointed', 'fear.scared', 'shame.embarrassed', 'surprise.shocked', 'shame.guilty'],
  'body.tense-shoulders': ['fear.overwhelmed', 'anger.frustrated', 'fear.worried', 'anger.defensive', 'low.drained'],
  'body.clenched-fists': ['anger.enraged', 'anger.frustrated', 'anger.defensive', 'fear.scared', 'anger.betrayed'],
  'body.restless-hands': ['fear.nervous', 'anger.impatient', 'disgust.bored', 'low.restless', 'fear.anxious'],
  'body.cold-hands': ['fear.nervous', 'fear.scared', 'low.exhausted', 'fear.anxious', 'surprise.shocked'],
  'body.trembling': ['fear.scared', 'joy.excited', 'anger.enraged', 'fear.nervous', 'fear.vulnerable'],
  'body.hard-to-sit-still': ['low.restless', 'joy.excited', 'anger.impatient', 'fear.anxious', 'disgust.bored'],
  'body.energized': ['joy.excited', 'joy.inspired', 'joy.confident', 'joy.playful', 'low.restless'],
  'body.warmth': ['connection.loved', 'calm.comfortable', 'joy.grateful', 'calm.content', 'connection.accepted'],
  'body.relaxed-muscles': ['joy.peaceful', 'calm.relieved', 'calm.comfortable', 'joy.satisfied', 'connection.accepted'],
  'body.still': ['joy.peaceful', 'calm.present', 'low.numb', 'calm.content', 'surprise.amazed'],
  'body.heavy-limbs': ['low.exhausted', 'low.unmotivated', 'sadness.discouraged', 'sadness.grieving', 'low.drained'],
  'body.numb': ['low.numb', 'low.disconnected', 'surprise.shocked', 'fear.overwhelmed', 'low.exhausted'],
  'body.frozen': ['fear.scared', 'surprise.shocked', 'fear.overwhelmed', 'shame.embarrassed', 'fear.helpless'],
  'body.sweating': ['fear.nervous', 'shame.embarrassed', 'joy.excited', 'fear.scared', 'disgust.uncomfortable'],
  'body.chills': ['surprise.amazed', 'fear.scared', 'joy.inspired', 'disgust.uncomfortable', 'surprise.shocked'],
  'body.warm-face': ['shame.embarrassed', 'anger.enraged', 'disgust.ashamed', 'joy.excited', 'connection.appreciated'],
  'body.watery-eyes': ['sadness.hurt', 'joy.grateful', 'sadness.grieving', 'calm.relieved', 'fear.overwhelmed'],
  'body.heavy-eyes': ['low.exhausted', 'disgust.bored', 'low.drained', 'calm.comfortable', 'sadness.melancholy'],
  'body.furrowed-brow': ['surprise.confused', 'fear.worried', 'anger.annoyed', 'joy.curious', 'disgust.judgmental'],
  'body.tight-jaw': ['anger.frustrated', 'anger.annoyed', 'fear.anxious', 'anger.resentful', 'fear.overwhelmed'],
  'body.tight-throat': ['sadness.hurt', 'connection.loved', 'sadness.grieving', 'fear.nervous', 'anger.betrayed'],
  'body.shallow-breathing': ['fear.anxious', 'fear.scared', 'joy.excited', 'fear.overwhelmed', 'anger.enraged'],
  'body.slow-breathing': ['joy.peaceful', 'calm.relieved', 'low.exhausted', 'calm.present', 'sadness.melancholy'],
};

/**
 * Where each sensation stands on the outer ring: beside a family that its own list above names, so the
 * three rings read as one. Clockwise within a family. It is a place to find a word and says nothing about
 * what someone feels. Three to a family, and four where the body has the most to say.
 */
export const BESIDE: Readonly<Record<string, readonly string[]>> = {
  joy: ['body.stomach-flutter', 'body.racing-heart', 'body.energized'],
  connection: ['body.warm-chest', 'body.warmth', 'body.tight-throat'],
  anger: ['body.tight-jaw', 'body.clenched-fists', 'body.tense-shoulders'],
  surprise: ['body.chills', 'body.cold-hands', 'body.frozen'],
  shame: ['body.warm-face', 'body.sinking-stomach', 'body.tight-stomach'],
  fear: ['body.tight-chest', 'body.shallow-breathing', 'body.trembling', 'body.restless-hands'],
  low: ['body.hard-to-sit-still', 'body.numb', 'body.heavy-limbs', 'body.heavy-eyes'],
  sadness: ['body.empty-feeling', 'body.heavy-chest', 'body.watery-eyes'],
  disgust: ['body.queasy', 'body.sweating', 'body.furrowed-brow'],
  calm: ['body.slow-breathing', 'body.still', 'body.relaxed-muscles'],
};
