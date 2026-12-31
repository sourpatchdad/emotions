import type React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export type MeltProps = {
  /** Names what it holds. Another name is another thing. */
  id: string;
  style?: StyleProp<ViewStyle>;
  /** For what is inside, when it has to fill the space or keep a margin. */
  inner?: StyleProp<ViewStyle>;
  /** Once something else is in it, and before anyone sees it. */
  onTurn?: () => void;
  children: React.ReactNode;
};

/** On a phone what is inside fades by itself (Fade, Swap). Melt.web.tsx does it all in one in a browser. */
export const Melt = ({ style, inner, children }: MeltProps) => (
  <View style={style}>
    <View style={inner}>{children}</View>
  </View>
);
