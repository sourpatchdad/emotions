// What is already on people's phones. A failure here means an update would break their history.
// Fix the change that caused it. Only ever add to the lists below.
import { FAMILIES, familyOf, findFeeling, findSensation, nameOf, sensationKey } from '../src/domain/vocabulary';
import { MIGRATIONS } from '../src/storage/sqlite/migrations';

// Saved check-ins hold these ids. Reword a name freely, but its id stays.
const SAVED_IDS = [
  'joy.excited: racing-heart trembling-hands electrified',
  'joy.grateful: warm-chest soft-sigh tearful-eyes',
  'joy.peaceful: slow-breath loose-limbs',
  'joy.playful: bouncy-energy smiling-jaw',
  'anger.frustrated: clenched-jaw tense-shoulders tight-grip',
  'anger.resentful: burning-chest tight-stomach',
  'anger.enraged: hot-face pounding-heart sharp-breath',
  'anger.annoyed: furrowed-brow restless-hands',
  'surprise.amazed: wide-eyes held-breath',
  'surprise.shocked: frozen-body sharp-inhale cold-rush',
  'surprise.confused: furrowed-brow slow-blink',
  'fear.anxious: shallow-breath stomach-knot restless-legs',
  'fear.worried: tight-chest clenched-jaw',
  'fear.scared: cold-sweat frozen-body quick-pulse',
  'fear.insecure: sinking-gut trembling-voice',
  'sadness.lonely: hollow-chest heavy-limbs',
  'sadness.disappointed: sunken-posture tight-throat',
  'sadness.hopeless: numb-body cold-hands slow-breath',
  'sadness.melancholy: heavy-eyelids slow-heart',
  'disgust.repulsed: nauseous-stomach tight-throat',
  'disgust.judgmental: furrowed-brow cool-posture',
  'disgust.ashamed: burning-cheeks sunken-head hollow-stomach',
  'disgust.bored: heavy-eyes loose-jaw',
];

// Phones run each of these once, in order, and never again. A change to the tables is a new one at the end.
const SHIPPED_MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS check_ins (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL,
    direction TEXT NOT NULL,
    who TEXT,
    what TEXT,
    place TEXT
  );
  CREATE TABLE IF NOT EXISTS check_in_entries (
    id TEXT PRIMARY KEY NOT NULL,
    check_in_id TEXT NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    core_id TEXT NOT NULL,
    nuance_id TEXT NOT NULL,
    symptom_id TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_check_ins_created_at ON check_ins(created_at);
  CREATE INDEX IF NOT EXISTS idx_check_in_entries_check_in_id ON check_in_entries(check_in_id);`,
  `ALTER TABLE check_ins ADD COLUMN all_day INTEGER NOT NULL DEFAULT 0;`,
  `ALTER TABLE check_ins ADD COLUMN starred INTEGER NOT NULL DEFAULT 0;`,
  `CREATE TABLE check_in_entries_next (
    id TEXT PRIMARY KEY NOT NULL,
    check_in_id TEXT NOT NULL REFERENCES check_ins(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    core_id TEXT,
    nuance_id TEXT,
    symptom_id TEXT,
    CHECK (core_id IS NOT NULL OR nuance_id IS NOT NULL OR symptom_id IS NOT NULL)
  );
  INSERT INTO check_in_entries_next (id, check_in_id, position, core_id, nuance_id, symptom_id)
    SELECT id, check_in_id, position, core_id, nuance_id, symptom_id FROM check_in_entries;
  DROP TABLE check_in_entries;
  ALTER TABLE check_in_entries_next RENAME TO check_in_entries;
  CREATE INDEX idx_check_in_entries_check_in_id ON check_in_entries(check_in_id);`,
];

// Feelings, families and sensations saved since the body signal became its own thing. Add new ones here.
const SAVED_SINCE = {
  families: 'joy connection anger surprise shame fear low sadness disgust calm',
  feelings: `joy.proud joy.hopeful joy.confident joy.curious joy.inspired joy.satisfied
    connection.loved connection.close connection.supported connection.understood connection.appreciated
    connection.accepted connection.included anger.impatient anger.defensive anger.betrayed
    surprise.conflicted surprise.torn surprise.hesitant shame.embarrassed shame.guilty shame.inadequate
    fear.overwhelmed fear.nervous fear.uncertain fear.vulnerable fear.helpless low.drained low.numb
    low.exhausted low.unmotivated low.disconnected low.restless sadness.hurt sadness.discouraged
    sadness.rejected sadness.grieving sadness.heartbroken disgust.uncomfortable calm.content calm.relieved
    calm.comfortable calm.present calm.okay calm.indifferent`,
  sensations: `racing-heart tight-chest heavy-chest warm-chest empty-feeling tight-stomach stomach-flutter queasy
    sinking-stomach tense-shoulders clenched-fists restless-hands cold-hands trembling hard-to-sit-still
    energized warmth relaxed-muscles still heavy-limbs numb frozen sweating chills warm-face watery-eyes
    heavy-eyes furrowed-brow tight-jaw tight-throat shallow-breathing slow-breathing`,
};

it('still knows every feeling and body signal a saved check-in can hold', () => {
  const missing = SAVED_IDS.flatMap((line) => {
    const [feeling, signals] = line.split(': ');
    const ids = signals.split(' ').map((s) => `${feeling}.${s}`);
    return [
      ...(findFeeling(feeling) && familyOf(feeling) ? [] : [feeling]),
      ...ids.filter((id) => nameOf(id, 'en') === id || nameOf(id, 'es') === id || nameOf(sensationKey(id), 'es') === sensationKey(id)),
    ];
  });
  expect(missing).toEqual([]);
  const words = (list: string) => list.split(/\s+/);
  expect(words(SAVED_SINCE.families).filter((id) => !FAMILIES.some((f) => f.id === id))).toEqual([]);
  expect(words(SAVED_SINCE.feelings).filter((id) => !findFeeling(id))).toEqual([]);
  expect(words(SAVED_SINCE.sensations).filter((id) => !findSensation(`body.${id}`))).toEqual([]);
});

it('says the words a person picked, even where the word has changed since', () => {
  expect(nameOf('disgust.ashamed.burning-cheeks', 'en')).toBe('Burning cheeks');
  expect(nameOf('fear.worried.clenched-jaw', 'es')).toBe('Mandíbula tensa');
});

it('never edits a change to the tables that phones have already made', () => {
  expect(MIGRATIONS.slice(0, SHIPPED_MIGRATIONS.length)).toEqual(SHIPPED_MIGRATIONS);
});
