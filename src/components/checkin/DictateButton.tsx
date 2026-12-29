import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Language } from '../../i18n';
import { localeTag } from '../../i18n/locale';
import { dictationReady, startDictation } from '../../speech/dictation';
import type { Dictation } from '../../speech/types';
import { HIT, radius, space, type, ui, usePalette } from '../../theme';
import { MicIcon } from '../ui/Icons';

type Props = { value: string; maxLength: number; onChange: (text: string) => void; disabled?: boolean };

/**
 * Types what the person says. It shows only where the device does this by itself, so a voice
 * never leaves it, and no sound is kept.
 */
export function DictateButton({ value, maxLength, onChange, disabled }: Props) {
  const p = usePalette();
  const { t, i18n } = useTranslation();
  const locale = localeTag((i18n.language?.startsWith('es') ? 'es' : 'en') as Language);
  const [ready, setReady] = useState(false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const session = useRef<Dictation | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    let here = true;
    void dictationReady(locale).then((ok) => here && setReady(ok));
    return () => {
      here = false;
    };
  }, [locale]);

  // Closing the sheet or saving stops listening, and words that land after that are dropped.
  useEffect(() => {
    if (disabled) stopNow();
  }, [disabled]);
  useEffect(() => stopNow, []);

  function stopNow() {
    const running = session.current;
    session.current = null;
    running?.stop();
    setListening(false);
  }

  if (!ready) return null;

  const toggle = () => {
    if (session.current) {
      session.current.stop();
      return;
    }
    // Spoken words follow whatever is already written.
    const before = value.trim() ? `${value.trimEnd()} ` : '';
    setProblem(null);
    setListening(true);
    let mine: Dictation | null = null;
    let ended = false;
    mine = startDictation(locale, {
      onText: (text) => {
        if (session.current === mine) change.current((before + text).slice(0, maxLength));
      },
      onEnd: (reason) => {
        ended = true;
        if (session.current !== mine) return;
        session.current = null;
        setListening(false);
        if (reason !== 'done') setProblem(t(reason === 'denied' ? 'context.micDenied' : 'context.sayFailed'));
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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled, busy: listening }}
        disabled={disabled}
        onPress={toggle}
        style={({ pressed }) => [
          styles.button,
          { borderColor: listening ? p.ink : p.hair, opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
        ]}
      >
        {listening ? <View style={[styles.stop, { backgroundColor: p.ink }]} /> : <MicIcon color={p.ink} size={18} />}
        <Text accessibilityLiveRegion="polite" style={[type.footnote, ui.medium, { color: p.ink }]}>
          {listening ? t('context.listening') : label}
        </Text>
      </Pressable>
      {problem ? (
        <Text accessibilityLiveRegion="polite" style={[type.footnote, { color: p.danger }]}>
          {problem}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: space.sm, gap: space.xs, alignItems: 'flex-start' },
  button: {
    minHeight: HIT - 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderWidth: 1.5,
  },
  stop: { width: 12, height: 12, borderRadius: 2, margin: 3 },
});
