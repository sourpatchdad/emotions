import React, { useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { News } from '../News';
import type { Language } from '../../i18n';
import { localeTag } from '../../i18n/locale';
import { dictationWay, startDictation } from '../../speech/dictation';
import type { Dictation, DictationWay } from '../../speech/types';
import { bubble, radius, space, type, ui, usePalette } from '../../theme';
import { MicIcon } from '../Icons';
import { LeavingContext } from '../Sheet';
import { Tap } from '../Tap';

type Props = {
  value: string;
  maxLength: number;
  onChange: (text: string) => void;
  /** Goes to the field and says where the microphone is: on the keyboard, or with the computer's own keys. */
  onType: (computer: boolean) => void;
  disabled?: boolean;
};

/**
 * Types what the person says. The app listens only where the device does this by itself, so a
 * voice never leaves it, and no sound is kept. Elsewhere it opens the keyboard and points to the
 * microphone there, or says which keys of a computer start it. It is always there.
 */
export function DictateButton({ value, maxLength, onChange, onType, disabled }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const locale = localeTag((i18n.language?.startsWith('es') ? 'es' : 'en') as Language);
  const [way, setWay] = useState<DictationWay | null>(null);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const session = useRef<Dictation | null>(null);
  /** What it wrote into the field, to tell that from typing. */
  const wrote = useRef(new Set<string>());
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    let here = true;
    void dictationWay(locale).then((found) => here && setWay(found));
    return () => {
      here = false;
    };
  }, [locale]);

  // Closing the sheet or saving stops listening, and words that land after that are dropped.
  const leaving = useContext(LeavingContext);
  useEffect(() => {
    if (disabled || leaving) stopNow();
  }, [disabled, leaving]);
  // It never listens behind another app. `inactive` is also the phone asking for the microphone.
  useEffect(() => {
    const away = AppState.addEventListener('change', (state) => state === 'background' && session.current?.stop());
    return () => away.remove();
  }, []);
  useEffect(() => stopNow, []);
  // Typing takes over. Otherwise the next word heard would put back what was there before.
  useEffect(() => {
    if (session.current && !wrote.current.has(value)) stopNow();
  }, [value]);

  function stopNow() {
    const running = session.current;
    session.current = null;
    running?.stop();
    setListening(false);
  }

  const toggle = () => {
    if (way !== 'device') {
      // Right in the tap: a phone's browser opens the keyboard for nothing later.
      onType(way === 'computer');
      return;
    }
    if (session.current) {
      session.current.stop();
      return;
    }
    // Spoken words follow whatever is already written.
    const before = value.trim() ? `${value.trimEnd()} ` : '';
    wrote.current = new Set([value]);
    setProblem(null);
    setListening(true);
    let mine: Dictation | null = null;
    let ended = false;
    mine = startDictation(locale, {
      onText: (text) => {
        if (session.current !== mine) return;
        const next = (before + text).slice(0, maxLength);
        wrote.current.add(next);
        change.current(next);
      },
      onEnd: (reason) => {
        ended = true;
        if (session.current !== mine) return;
        session.current = null;
        setListening(false);
        if (reason === 'cannot') {
          // The keyboard has a microphone that may know the language.
          setWay('keyboard');
          onType(false);
          return;
        }
        if (reason !== 'done') setProblem(t(reason === 'denied' ? (Platform.OS === 'web' ? 'context.micDeniedWeb' : 'context.micDenied') : 'context.sayFailed'));
      },
    });
    if (ended) {
      setListening(false);
      setProblem(t('context.sayFailed'));
    } else {
      session.current = mine;
    }
  };

  const label = t(listening ? 'context.stopListening' : 'context.say');
  return (
    <View style={styles.box}>
      <Tap
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled, busy: listening }}
        disabled={disabled}
        onPress={toggle}
        hitSlop={bubble.slop.small}
        style={({ pressed }) => [
          styles.button,
          { borderColor: listening ? p.ink : p.hair, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
        ]}
      >
        {listening ? <View style={[styles.stop, { backgroundColor: p.ink }]} /> : <MicIcon color={p.ink} size={18} />}
        <Text accessibilityLiveRegion="polite" style={[type.footnote, ui.medium, { color: p.ink }]}>
          {listening ? t('context.listening') : label}
        </Text>
      </Tap>
      {problem ? (
        <News style={[type.footnote, { color: p.danger }]}>{problem}</News>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: space.sm, gap: space.xs, alignItems: 'flex-start' },
  button: {
    ...bubble.small,
    flexDirection: 'row',
    alignItems: 'center',
    gap: bubble.gap,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  stop: { width: 12, height: 12, borderRadius: 2, margin: 3 },
});
