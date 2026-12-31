import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { light } from '../../theme';
import { EntryPainting } from '../journal/EntryPainting';
import type { Card } from './contents';

/** A check-in's painting as a picture a canvas can take, in the light colors a share always has. `width` is in pixels. */
export async function drawPainting(of: Card['painting'], width: number): Promise<HTMLImageElement> {
  const page = document.createElement('div');
  const root = createRoot(page);
  let drawn: string;
  try {
    flushSync(() => root.render(<EntryPainting checkIn={of} shape="dome" width={width} palette={light} />));
    drawn = new XMLSerializer().serializeToString(page.querySelector('svg')!);
  } finally {
    root.unmount();
  }
  const url = URL.createObjectURL(new Blob([drawn], { type: 'image/svg+xml' }));
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    return picture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
