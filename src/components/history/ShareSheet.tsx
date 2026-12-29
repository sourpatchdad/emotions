import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { labelFor } from '../../data/lookup';
import type { CheckIn } from '../../db/types';
import { localeTag } from '../../i18n/locale';
import { formatCheckInsForShare, type FormatCheckInsOptions } from '../../share/formatCheckIns';
import {
  PictureTooLongError,
  makeReportFile,
  opensShareSheet,
  sendText,
  type ReportFile,
  type ReportKind,
} from '../../share/reportFile';
import { bubble, HIT, radius, space, type, ui, usePalette } from '../../theme';
import { ChoicePill } from '../ui/ChoicePill';
import { PillButton } from '../ui/PillButton';
import { useReduceMotion } from '../ui/useReduceMotion';
import { dayKeyOfIso, type Lang } from './dates';

/** A set of check-ins that can be shared together. */
export type ShareScope = {
  /** "This day", "This week". */
  label: string;
  checkIns: CheckIn[];
  /** The dates it covers, for the heading. */
  rangeLabel: string;
  includeDayHeadings?: boolean;
};

type Props = {
  visible: boolean;
  /** Smallest first. A choice shows only when there is more than one. */
  scopes: ShareScope[];
  lang: Lang;
  onClose: () => void;
};

type Format = ReportKind | 'text';
const FORMATS: Format[] = ['picture', 'pdf', 'text'];

/** Pick what to share and how it looks, see it, then hand it to the phone's share sheet. */
export function ShareSheet({ visible, onClose, ...rest }: Props) {
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      {visible ? <Sheet onClose={onClose} {...rest} /> : null}
    </Modal>
  );
}

function Sheet({ scopes, lang, onClose }: Omit<Props, 'visible'>) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [scopeIndex, setScopeIndex] = useState(0);
  const [format, setFormat] = useState<Format>('picture');
  // Made ahead of the tap: a browser opens its share sheet only straight from one.
  const [file, setFile] = useState<ReportFile | null>(null);
  const [status, setStatus] = useState<{ text: string; failed?: boolean } | null>(null);

  const scope = scopes[scopeIndex] ?? scopes[0];
  const { opts, name } = useMemo(() => {
    const days = scope.checkIns.map((c) => dayKeyOfIso(c.createdAt)).sort();
    const options: FormatCheckInsOptions = {
      rangeLabel: scope.rangeLabel,
      includeDayHeadings: scope.includeDayHeadings,
      lang,
      t,
      labelFor,
      locale: localeTag(lang),
    };
    const dates = [...new Set([days[0], days[days.length - 1]])].join('-');
    return { opts: options, name: `${t('settings.copyFileName')}-${dates}` };
  }, [scope, lang, t]);
  const message = useMemo(() => formatCheckInsForShare(scope.checkIns, opts), [scope, opts]);

  useEffect(() => {
    setFile(null);
    setStatus(null);
    if (format === 'text') return;
    let current = true;
    let made: ReportFile | null = null;
    makeReportFile(format, name, scope.checkIns, opts, getLocales()[0]?.regionCode).then(
      (next) => {
        if (!current) return next.release();
        made = next;
        setFile(next);
      },
      (cause) => {
        if (!current) return;
        const key = cause instanceof PictureTooLongError ? 'shareSheet.tooLong' : 'shareSheet.failed';
        setStatus({ text: t(key), failed: true });
      },
    );
    return () => {
      current = false;
      made?.release();
    };
  }, [format, scope, opts, name, t]);

  const send = async () => {
    setStatus(null);
    try {
      const result = await (format === 'text' ? sendText(name, message) : file!.send());
      if (result === 'shared') onClose();
      if (result === 'downloaded') setStatus({ text: t('shareSheet.downloaded') });
    } catch {
      setStatus({ text: t('shareSheet.failed'), failed: true });
    }
  };

  const heading = (text: string) => <Text style={[type.footnote, ui.strong, { color: p.inkSoft }]}>{text}</Text>;

  return (
    <View style={[styles.sheet, { backgroundColor: p.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.headerButton} hitSlop={4}>
          <Text style={[type.body, { color: p.inkSoft }]}>{t('history.cancel')}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[type.title, { color: p.ink }]}>
          {t('shareSheet.title')}
        </Text>
        {scopes.length > 1 ? (
          <View style={styles.group}>
            {heading(t('history.shareChoose'))}
            <View style={styles.pills}>
              {scopes.map((s, i) => (
                <ChoicePill key={s.label} label={s.label} selected={i === scopeIndex} onPress={() => setScopeIndex(i)} />
              ))}
            </View>
          </View>
        ) : null}
        <View style={styles.group}>
          {heading(t('shareSheet.format'))}
          <View style={styles.pills}>
            {FORMATS.map((f) => (
              <ChoicePill key={f} label={t(`shareSheet.${f}`)} selected={f === format} onPress={() => setFormat(f)} />
            ))}
          </View>
        </View>
        {format === 'text' ? (
          <View style={[styles.text, { backgroundColor: p.surface }]}>
            <Text style={[type.callout, { color: p.ink }]}>{message}</Text>
          </View>
        ) : file ? (
          <View style={styles.group}>
            {file.pages > 1 ? heading(t('share.page', { page: 1, pages: file.pages })) : null}
            <Image
              source={{ uri: file.preview }}
              accessibilityLabel={message}
              resizeMode="contain"
              style={[styles.preview, { aspectRatio: file.ratio, borderColor: p.hair }]}
            />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: p.hair, paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.footerColumn}>
          <Text
            accessibilityLiveRegion="polite"
            style={[type.footnote, { color: status?.failed ? p.danger : status ? p.ink : p.inkSoft }]}
          >
            {status?.text ?? t(format === 'text' || file ? 'shareSheet.privacy' : 'shareSheet.preparing')}
          </Text>
          <PillButton
            label={t(opensShareSheet() ? 'shareSheet.share' : 'shareSheet.download')}
            onPress={() => void send()}
            disabled={format !== 'text' && !file}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', paddingHorizontal: space.md },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  group: { marginTop: space.lg, gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  preview: { width: '100%', borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: radius.cell },
  text: { marginTop: space.lg, borderRadius: radius.cell, padding: space.lg },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: 560 - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
