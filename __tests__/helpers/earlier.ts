// Made-up check-ins in the shape the app stored before a feeling and a body signal came apart.
export const EARLIER_TABLES = {
  checkIns: [
    { id: 'old-1', created_at: '2026-05-03T14:10:00.000Z', direction: 'inside-out', who: 'Sam', what: 'Slow lunch', place: 'Home', all_day: 0, starred: 1 },
    { id: 'old-2', created_at: '2026-05-04T17:00:00.000Z', direction: 'outside-in', who: null, what: null, place: null, all_day: 1, starred: 0 },
    // From before days and stars existed.
    { id: 'old-3', created_at: '2026-05-01T08:00:00.000Z', direction: 'inside-out', who: null, what: 'Ma\u00f1ana', place: null },
  ],
  entries: [
    { id: 'e2', check_in_id: 'old-1', position: 1, core_id: 'fear', nuance_id: 'fear.worried', symptom_id: 'fear.worried.tight-chest' },
    { id: 'e1', check_in_id: 'old-1', position: 0, core_id: 'joy', nuance_id: 'joy.grateful', symptom_id: 'joy.grateful.warm-chest' },
    { id: 'e3', check_in_id: 'old-2', position: 0, core_id: 'disgust', nuance_id: 'disgust.ashamed', symptom_id: 'disgust.ashamed.burning-cheeks' },
    { id: 'e4', check_in_id: 'old-3', position: 0, core_id: 'sadness', nuance_id: 'sadness.melancholy', symptom_id: 'sadness.melancholy.slow-heart' },
  ],
};

/** The same check-ins as the app reads them, newest first. */
export const EARLIER_CHECK_INS = [
  { id: 'old-2', createdAt: '2026-05-04T17:00:00.000Z', allDay: true, direction: 'outside-in', who: null, what: null, where: null,
    entries: [{ coreId: 'disgust', nuanceId: 'disgust.ashamed', symptomId: 'disgust.ashamed.burning-cheeks' }] },
  { id: 'old-1', createdAt: '2026-05-03T14:10:00.000Z', starred: true, direction: 'inside-out', who: 'Sam', what: 'Slow lunch', where: 'Home',
    entries: [
      { coreId: 'joy', nuanceId: 'joy.grateful', symptomId: 'joy.grateful.warm-chest' },
      { coreId: 'fear', nuanceId: 'fear.worried', symptomId: 'fear.worried.tight-chest' },
    ] },
  { id: 'old-3', createdAt: '2026-05-01T08:00:00.000Z', direction: 'inside-out', who: null, what: 'Ma\u00f1ana', where: null,
    entries: [{ coreId: 'sadness', nuanceId: 'sadness.melancholy', symptomId: 'sadness.melancholy.slow-heart' }] },
];
