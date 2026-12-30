import { useEffect, useRef } from 'react';
import { createBackStack, type Level } from './backStack';

const KEY = 'feelingsDepth';

function start() {
  const { history } = window;
  const mark = (depth: number) => ({ ...(history.state as object | null), [KEY]: depth });
  const stack = createBackStack({
    depth: () => (history.state as Record<string, number> | null)?.[KEY] ?? null,
    push: (depth) => history.pushState(mark(depth), ''),
    replace: (depth) => history.replaceState(mark(depth), ''),
    go: (steps) => history.go(steps),
  });
  window.addEventListener('popstate', stack.moved);
  stack.start();
  return stack;
}
let stack: ReturnType<typeof start> | undefined;

/** While `active`, the browser's Back button calls `leave`. It may stay, by not going away. */
export function useBrowserBack(active: boolean, level: Level, leave: () => void): void {
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    stack ??= start();
    if (active) return stack.add({ level, leave: () => latest.current() });
  }, [active, level]);
}
