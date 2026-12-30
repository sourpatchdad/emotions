import { useSyncExternalStore } from 'react';

/**
 * Which demo this page is. scripts/demo/build.mjs puts "1.0.0 <commit> <time>" in as it builds one.
 * Every other build has nothing here: the web version of main, a preview, and the installed app.
 */
export type DemoBuild = { version: string; commit: string; made: string };

export function readBuild(said: string | undefined): DemoBuild | null {
  const [, version, commit, made] = /^(\S+) ([0-9a-f]{40}) (\S+)$/.exec(said ?? '') ?? [];
  return made && !Number.isNaN(Date.parse(made)) ? { version, commit, made } : null;
}

export const DEMO = readBuild(process.env.EXPO_PUBLIC_DEMO_BUILD);

let newer = false;
const marks = new Set<() => void>();

/** Asks the demo's own server which build it has now. It sends nothing. With no answer, this page is as good as any. */
export async function lookForNewer(): Promise<void> {
  try {
    const answer = await fetch('/version.json', { cache: 'no-store' });
    const { build } = await answer.json();
    const found = !!DEMO && typeof build === 'string' && build !== DEMO.commit;
    if (found === newer) return;
    newer = found;
    marks.forEach((tell) => tell());
  } catch {
    // Offline, or the demo is changing over right now.
  }
}

const onReturn = () => {
  if (document.visibilityState === 'visible') void lookForNewer();
};
function watch(tell: () => void) {
  if (marks.size === 0) document.addEventListener('visibilitychange', onReturn);
  marks.add(tell);
  return () => {
    marks.delete(tell);
    if (marks.size === 0) document.removeEventListener('visibilitychange', onReturn);
  };
}

/** True once the demo has a newer build than this page. It looks when someone comes back to the page, and never on a timer. */
export const useNewer = () => useSyncExternalStore(watch, () => newer);
