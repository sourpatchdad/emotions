import type { Level } from './backStack';

/** Phones have a back gesture of their own. */
export function useBrowserBack(_active: boolean, _level: Level, _leave: () => void): void {}
