import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type Svg from 'react-native-svg';
import { atEasel, type Order } from './easelOrders';
import { SharePicture } from './SharePicture';

/**
 * Where a phone draws the picture it shares. iOS makes a picture only of a drawing that is on the screen, at the size
 * it has there, so this one is, out of sight and out of reach of a screen reader. It lives inside the share page and goes with it.
 */
export function Easel() {
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => atEasel(setOrder), []);
  return order ? <Drawing key={order.id} order={order} /> : null;
}

function Drawing({ order }: { order: Order }) {
  const drawing = useRef<Svg>(null);
  const { report, card, palette, width, height, done } = order;
  // Once it has a size it is on the screen. A frame later everything in it is too.
  const take = () => requestAnimationFrame(() => drawing.current?.toDataURL((png) => done(png), { width, height }));
  return (
    <View aria-hidden accessibilityElementsHidden pointerEvents="none" style={styles.away}>
      <View onLayout={take} style={{ width, height }}>
        <SharePicture ref={drawing} report={report} card={card} palette={palette} width={width} height={height} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ away: { position: 'absolute', top: 0, left: 0, width: 0, height: 0, overflow: 'hidden', opacity: 0 } });
