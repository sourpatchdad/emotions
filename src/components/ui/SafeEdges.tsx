import type { ReactNode } from 'react';

/** iOS and Android report their own edges. The web build corrects them in SafeEdges.web.tsx. */
export function SafeEdges({ children }: { children: ReactNode }) {
  return children;
}
