// What is already on people's phones. A failure here means an update would break their history.
// Fix the change that caused it. Only ever add to the lists below.
import { MIGRATIONS } from '../src/storage/database';
import { EMOTIONS } from '../src/domain/vocabulary/emotions';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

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
];

it('still knows every feeling and body signal a saved check-in can hold', () => {
  const now = new Map(EMOTIONS.flatMap((e) => e.children).map((n) => [n.id, n.symptoms.map((s) => s.id)]));
  const missing = SAVED_IDS.flatMap((line) => {
    const [nuance, signals] = line.split(': ');
    return signals.split(' ').map((s) => `${nuance}.${s}`).filter((id) => !now.get(nuance)?.includes(id));
  });
  expect(missing).toEqual([]);
});

it('never edits a change to the tables that phones have already made', () => {
  expect(MIGRATIONS.slice(0, SHIPPED_MIGRATIONS.length)).toEqual(SHIPPED_MIGRATIONS);
});
