import React, { useEffect, useRef, useState } from 'react';
import { PixelRatio, StyleSheet, View } from 'react-native';
import type Svg from 'react-native-svg';
import { atEasel, type Order } from './easelOrders';
import { SharePicture } from './SharePicture';

/** How wide the drawing is on the screen, in points. The picture is drawn again from it at its own size, so a small one is enough. */
const SMALL = 24;

/**
 * Where Android draws the picture it shares. It makes a picture only of a drawing that the screen has really drawn: one that is
 * clear or cut away is passed over, and the picture never comes. So this one is small, and too faint to see.
 */
export function Easel() {
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => atEasel(setOrder), []);
  return order ? <Drawing key={order.id} order={order} /> : null;
}

function Drawing({ order }: { order: Order }) {
  const drawing = useRef<Svg>(null);
  const { report, card, palette, width, height, done } = order;
  // Android takes the size in pixels, and an iPhone in points.
  const size = { width: PixelRatio.getPixelSizeForLayoutSize(width), height: PixelRatio.getPixelSizeForLayoutSize(height) };
  const take = () => requestAnimationFrame(() => drawing.current?.toDataURL((png) => done(png), size));
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" collapsable={false} style={styles.faint} onLayout={take}>
      <SharePicture ref={drawing} report={report} card={card} palette={palette} width={SMALL} height={(SMALL * height) / width} />
    </View>
  );
}

const styles = StyleSheet.create({ faint: { position: 'absolute', top: 0, left: 0, opacity: 0.01 } });
