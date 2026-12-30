import React from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { PICTURES } from './pictures';

export type PictureName = keyof typeof PICTURES;

const WIDTH = 208;

/** A quiet window from the picture library, for a page with nothing on it yet. The words beside it say everything. */
export function Picture({ name, width = WIDTH }: { name: PictureName; width?: number }) {
  const [, , w, h] = /viewBox="([^"]+)"/.exec(PICTURES[name])![1].split(' ').map(Number);
  const height = Math.round((width * h) / w);
  return (
    <View aria-hidden style={{ width, height }}>
      <SvgXml xml={PICTURES[name]} width={width} height={height} />
    </View>
  );
}
