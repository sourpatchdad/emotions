import React, { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { feelingsOf } from '../../domain/checkIn';
import { minutesOf } from '../../domain/when';
import { Fade } from '../../ui/Fade';
import { Swap } from '../../ui/Swap';
import { momentOf } from '../../ui/TimeMark';
import { COLUMN } from '../../ui/layout';
import { useBox } from '../../ui/useBox';
import { EntryPainting, type Painted } from './EntryPainting';

/** Its share of the screen, so a small phone keeps room for the words. */
const SHARE = 0.225;
const MOST = 190;
/** On a phone turned sideways the words have all of it, and only a strip of land would be left. */
const SHORT = 480;
/** How much of it the last of the words stay clear of. Above that it is still nearly paper. */
const CLEAR = 0.94;

/** The painting on this screen, and the room the page leaves for it under its last words. */
export function useFoot(checkIn: Painted, pane = false): { drawing: React.ReactNode; under: number } | undefined {
  const { height } = useWindowDimensions();
  if (height < SHORT) return undefined;
  const tall = Math.round(Math.min(height * SHARE, MOST));
  return { drawing: <EntryFoot checkIn={checkIn} height={tall} pane={pane} />, under: Math.round(tall * CLEAR) };
}

/** A check-in's painting along the bottom of its page, always in sight. The words pass under its sky and fade there. */
function EntryFoot({ checkIn, height, pane }: { checkIn: Painted; height: number; /** Beside the list, where the page is as wide as its place. */ pane: boolean }) {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const box = useBox((size) => setWidth(Math.round(size.width)));
  const typing = useKeyboard();
  // The words keep to a column, and the painting reaches both edges of a wide page.
  const past = Platform.OS === 'web' || pane ? 0 : Math.max(0, (window.width - COLUMN) / 2);
  const looks = [feelingsOf(checkIn).join(), momentOf(minutesOf(new Date(checkIn.createdAt)), checkIn.allDay)].join('|');
  return (
    <View pointerEvents="none" {...box} style={[styles.foot, { height, left: -past, right: -past }]}>
      {width > 0 ? (
        <Fade arrives={Platform.OS !== 'web'} shown={!typing}>
          <Swap id={looks}>
            <EntryPainting checkIn={checkIn} shape="foot" width={width} height={height} />
          </Swap>
        </Fade>
      ) : null}
    </View>
  );
}

/** True while a phone's keyboard is up. The painting gives its room to what is written. */
function useKeyboard(): boolean {
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const on = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setUp(true));
    const off = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setUp(false));
    return () => {
      on.remove();
      off.remove();
    };
  }, []);
  return up;
}

const styles = StyleSheet.create({ foot: { position: 'absolute', bottom: 0 } });
