import type React from 'react';

export type PageProps = { ground: string; children: React.ReactNode };

/** What one tab shows. A phone changes from one to the next by itself (App.tsx). Page.web.tsx does it in a browser. */
export function Page({ children }: PageProps) {
  return children;
}
