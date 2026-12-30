export type Ring = 'core' | 'nuance' | 'symptom';
export type Direction = 'inside-out' | 'outside-in';
export type Stage = Ring | 'done';
export type Selections = { core: number | null; nuance: number | null; symptom: number | null };
