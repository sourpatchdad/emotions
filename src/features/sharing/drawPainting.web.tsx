import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import Svg from 'react-native-svg';
import type { Palette } from '../../theme';
import { BodyOn, type BodyPaint } from '../../ui/art/Body';
import { BODY, BODY_TALL } from '../../ui/art/bodyPlaces';
import { EntryPainting } from '../journal/EntryPainting';
import type { Card } from './contents';

/** A drawing as a picture a canvas can take. */
async function pictureOf(drawing: React.ReactElement): Promise<HTMLImageElement> {
  const page = document.createElement('div');
  const root = createRoot(page);
  let drawn: string;
  try {
    flushSync(() => root.render(drawing));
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

/** A check-in's painting, `width` pixels across. */
export const drawPainting = (of: Card['painting'], width: number, palette: Palette) =>
  pictureOf(<EntryPainting checkIn={of} shape="dome" width={width} palette={palette} />);

/** The body with what was felt in it, `width` pixels across. */
export const drawBody = (paint: BodyPaint, width: number, palette: Palette) =>
  pictureOf(
    <Svg width={width} height={Math.round((width * BODY_TALL) / BODY.width)} viewBox={`0 0 ${BODY.width} ${BODY_TALL}`}>
      <BodyOn paint={paint} palette={palette} />
    </Svg>,
  );
