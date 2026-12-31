// Made-up check-ins for the browser tests and the pictures. No real person wrote any of these.

export const NOW = new Date(2026, 9, 22, 18, 40);
/** Where the app kept check-ins before it used IndexedDB. Starting there also tests the move. */
export const EARLIER = 'feelings-wheel.check-ins.v1';

export type Row = [daysAgo: number, hour: number, feelings: string[], sensations: string[], who: string, where: string, note: string];

export const DIARY: Row[] = [
  [0, 8, ['joy.peaceful'], ['body.slow-breathing'], '', 'Home', ''],
  [1, 9, ['fear.anxious'], ['body.shallow-breathing'], 'Sam', 'Work', ''],
  [1, 19, ['joy.grateful'], ['body.warm-chest'], 'Mom', 'Home', 'Called Mom on the walk back. She laughed about the garden.'],
  [3, 20, ['sadness.lonely'], [], '', 'Home', 'Quiet house tonight.'],
  [5, 18, ['anger.frustrated', 'fear.anxious'], ['body.tight-jaw'], 'Sam', 'Work', 'The meeting ran long and nobody said why.'],
  [8, 12, ['fear.anxious'], ['body.tight-chest'], 'Sam', 'Work', ''],
  [9, 21, ['joy.playful'], [], 'Lee', 'The park', 'Lee brought the dog.'],
  [12, 7, [], ['body.tight-chest'], '', 'Home', 'Woke up like this. No idea why.'],
  [15, 13, ['joy.grateful'], [], 'Mom', 'Home', ''],
  [21, 22, ['sadness.lonely'], ['body.heavy-limbs'], '', 'Home', ''],
];

/** The check-ins as the app stored them before, so opening the app has to bring them along. */
export function earlier(rows: Row[] = DIARY) {
  const checkIns: object[] = [];
  const entries: object[] = [];
  rows.forEach(([days, hour, feelings, sensations, who, place, what], i) => {
    const at = new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - days, hour, 10);
    checkIns.push({ id: `c${i}`, created_at: at.toISOString(), direction: 'inside-out', who: who || null, what: what || null, place: place || null });
    const words = [...feelings.map((id) => [id.split('.')[0], id, null]), ...sensations.map((id) => [null, null, id])];
    words.forEach(([core_id, nuance_id, symptom_id], position) =>
      entries.push({ id: `c${i}-${position}`, check_in_id: `c${i}`, position, core_id, nuance_id, symptom_id }),
    );
  });
  return JSON.stringify({ checkIns, entries });
}
