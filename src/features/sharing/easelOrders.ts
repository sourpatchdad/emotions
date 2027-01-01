// How the code that makes a file asks the page for a drawing. One at a time: a newer order takes the place of one that waits.
import type { Palette } from '../../theme';
import type { Card } from './contents';
import type { Report } from './report';

export type Drawable = { report: Report; card: Card | null; palette: Palette; /** Whole points of the screen. */ width: number; height: number };
export type Order = Drawable & { id: number; done: (png: string | undefined) => void };

/** Longer than any picture takes. Without an answer by then there will be none. */
const PATIENCE = 8000;

let show: ((order: Order | null) => void) | null = null;
let last = 0;

/** The page that draws. Returns how to leave. */
export function atEasel(next: (order: Order | null) => void): () => void {
  show = next;
  return () => {
    if (show === next) show = null;
  };
}

/** The drawing as a PNG, in base64. */
export function drawn(what: Drawable, signal?: AbortSignal): Promise<string> {
  const id = ++last;
  return new Promise((resolve, reject) => {
    const end = (png?: string) => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', gone);
      if (id === last) show?.(null);
      if (png) resolve(png.replace(/\s/g, ''));
      else reject(new Error('The picture could not be drawn.'));
    };
    const gone = () => end();
    const timer = setTimeout(gone, PATIENCE);
    if (!show || signal?.aborted) return gone();
    signal?.addEventListener('abort', gone);
    show({ ...what, id, done: end });
  });
}
