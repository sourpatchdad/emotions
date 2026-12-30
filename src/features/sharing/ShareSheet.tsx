import React, { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { getLocales } from 'expo-localization';
import { labelFor } from '../../domain/vocabulary/lookup';
import type { CheckIn } from '../../storage/types';
import { localeTag } from '../../i18n/locale';
import { formatCheckInsForShare, type FormatCheckInsOptions } from './formatCheckIns';
import {
  PictureTooLongError,
  makeReportFile,
  opensShareSheet,
  reportFilesSupported,
  sendText,
  type ReportFile,
  type ReportKind,
} from './reportFile';
import { bubble, HIT, radius, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { PillButton } from '../../ui/PillButton';
import { useHelp } from '../help/Tour';
import { useReduceMotion } from '../../ui/useReduceMotion';
import { StarIcon } from '../../ui/Icons';
import { EMOTIONS } from '../../domain/vocabulary/emotions';
import { between, narrow, tallies, type Tally } from './select';
import { lastSharedDay, rememberShared } from './lastShared';
import { DateRange, type Range } from '../journal/DateRange';
import { coreColor } from '../journal/coreColor';
import { dayKey, dayKeyOfIso, keyToDate, shiftDays, type Lang } from '../journal/dates';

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
  /** Every check-in, newest first. Given, the person can also choose the dates and the feelings. */
  all?: readonly CheckIn[];
  /** A core emotion the page was already narrowed to. */
  feeling?: string | null;
  lang: Lang;
  onClose: () => void;
};

type Format = ReportKind | 'text';
const FORMATS: Format[] = reportFilesSupported ? ['picture', 'pdf', 'text'] : ['text'];
/** Longer than this, a choice of dates starts as a PDF: one picture of it would be too long to read. */
const PICTURE_DAYS = 7;
/** Names on each line of the summary. The check-ins under it hold the rest. */
const MOST = 5;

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

function Sheet({ scopes, all, feeling, lang, onClose }: Omit<Props, 'visible'>) {
  const p = usePalette();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const locale = localeTag(lang);
  const today = dayKey(new Date());
  const [lastDay] = useState(lastSharedDay);
  const oldest = all?.length ? dayKeyOfIso(all[all.length - 1].createdAt) : today;
  const [range, setRange] = useState<Range>(() => {
    const from = lastDay ?? shiftDays(today, -29);
    return { from: from < oldest ? oldest : from, to: today };
  });
  const [cores, setCores] = useState<string[]>(feeling ? [feeling] : []);
  const [starredOnly, setStarredOnly] = useState(false);
  /** Which of the three choices is open under the row. */
  const [open, setOpen] = useState<'dates' | 'feelings' | 'format' | null>(null);
  // One check-in has no dates or feelings to choose, so its page needs no showing around.
  const help = useHelp('share', !!all);

  const choices = useMemo<ShareScope[]>(() => {
    if (!all) return scopes;
    const fmt = new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' });
    const scopeFor = (label: string, from: string, to: string): ShareScope => ({
      label,
      checkIns: between(all, from, to),
      rangeLabel:
        from === to
          ? fmt.format(keyToDate(from))
          : t('history.weekRange', { start: fmt.format(keyToDate(from)), end: fmt.format(keyToDate(to)) }),
      includeDayHeadings: true,
    });
    return [
      ...scopes,
      ...(lastDay ? [scopeFor(t('shareSheet.sinceLast'), lastDay, today)] : []),
      scopeFor(t('shareSheet.everything'), oldest, today),
      scopeFor(t('shareSheet.chooseDates'), range.from, range.to),
    ];
  }, [scopes, all, locale, t, lastDay, today, oldest, range]);
  const [scopeIndex, setScopeIndex] = useState(0);
  const [pickedFormat, setFormat] = useState<Format | null>(null);
  // Made ahead of the tap: a browser opens its share sheet only straight from one.
  const [file, setFile] = useState<ReportFile | null>(null);
  const [status, setStatus] = useState<{ text: string; failed?: boolean } | null>(null);

  const base = choices[scopeIndex] ?? choices[0];
  const custom = !!all && scopeIndex === choices.length - 1;
  const coresHere = useMemo(() => {
    const here = new Set(base.checkIns.flatMap((c) => c.entries.map((e) => e.coreId)));
    return EMOTIONS.map((e) => e.id).filter((id) => here.has(id));
  }, [base]);
  const chosen = useMemo(() => cores.filter((id) => coresHere.includes(id)), [cores, coresHere]);
  const starsHere = base.checkIns.some((c) => c.starred);
  /** The dates chosen, narrowed to the feelings and stars chosen. */
  const scope = useMemo<ShareScope>(() => {
    if (!all) return base;
    const stars = starredOnly && starsHere;
    const only = [...(stars ? [t('shareSheet.starred')] : []), ...chosen.map((id) => labelFor(id, lang))];
    return {
      ...base,
      checkIns: narrow(base.checkIns, chosen, stars),
      rangeLabel: [base.rangeLabel, ...only].join(', '),
    };
  }, [all, base, chosen, starredOnly, starsHere, lang, t]);
  const spread = new Set(scope.checkIns.map((c) => dayKeyOfIso(c.createdAt))).size;
  const format = pickedFormat ?? (spread > PICTURE_DAYS && FORMATS.includes('pdf') ? 'pdf' : FORMATS[0]);
  const nothing = scope.checkIns.length === 0;
  const { opts, name } = useMemo(() => {
    const days = scope.checkIns.map((c) => dayKeyOfIso(c.createdAt)).sort();
    const options: FormatCheckInsOptions = {
      rangeLabel: scope.rangeLabel,
      includeDayHeadings: scope.includeDayHeadings,
      lang,
      t,
      labelFor,
      locale,
      summary: summaryOf(scope.checkIns, lang, t),
    };
    const dates = [...new Set([days[0], days[days.length - 1]])].join('-');
    return { opts: options, name: `${t('settings.copyFileName')}-${dates}` };
  }, [scope, lang, locale, t]);
  const message = useMemo(() => formatCheckInsForShare(scope.checkIns, opts), [scope, opts]);

  useEffect(() => {
    setFile(null);
    setStatus(null);
    if (format === 'text' || nothing) return;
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
  }, [format, scope, opts, name, nothing, t]);

  const send = async () => {
    setStatus(null);
    try {
      const result = await (format === 'text' ? sendText(name, message) : file!.send());
      // One check-in is not a visit's worth, so only a choice of dates moves the marker.
      if (all && result !== 'cancelled') rememberShared(today);
      if (result === 'shared') onClose();
      if (result === 'downloaded') setStatus({ text: t('shareSheet.downloaded') });
    } catch {
      setStatus({ text: t('shareSheet.failed'), failed: true });
    }
  };

  const toggle = (which: typeof open) => () => setOpen(open === which ? null : which);
  const only = [...(starredOnly && starsHere ? [t('shareSheet.starred')] : []), ...chosen.map((id) => labelFor(id, lang))].join(', ');
  const closed = (which: NonNullable<typeof open>, label: string) => (
    <ChoicePill
      label={label}
      accessibilityLabel={`${t(`shareSheet.${which}`)}, ${label}`}
      selected={open === which}
      expanded={open === which}
      onPress={toggle(which)}
    />
  );

  return (
    <View style={[styles.sheet, { backgroundColor: p.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <Pressable accessibilityRole="button" onPress={onClose} style={styles.headerButton} hitSlop={4}>
          <Text style={[type.body, { color: p.inkSoft }]}>{t('history.cancel')}</Text>
        </Pressable>
        {help.button}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={[type.title, { color: p.ink }]}>
          {t('shareSheet.title')}
        </Text>
        {/* One row that says what will go. Each part opens its choices under it. */}
        <View ref={help.at('choices')} collapsable={false} style={styles.group}>
          <View style={styles.pills}>
            {choices.length > 1 ? closed('dates', base.label) : null}
            {all && (coresHere.length > 1 || starsHere) ? closed('feelings', only || t('shareSheet.allFeelings')) : null}
            {FORMATS.length > 1 ? closed('format', t(`shareSheet.${format}`)) : null}
          </View>
          {open ? (
            <View style={[styles.open, { backgroundColor: p.surface }]}>
              <View style={styles.pills}>
                {open === 'dates'
                  ? choices.map((s, i) => (
                      <ChoicePill
                        key={s.label}
                        label={s.label}
                        selected={i === scopeIndex}
                        onPress={() => {
                          setScopeIndex(i);
                          // The last one still has its two days to choose.
                          if (!all || i < choices.length - 1) setOpen(null);
                        }}
                      />
                    ))
                  : open === 'format'
                    ? FORMATS.map((f) => (
                        <ChoicePill
                          key={f}
                          label={t(`shareSheet.${f}`)}
                          selected={f === format}
                          onPress={() => {
                            setFormat(f);
                            setOpen(null);
                          }}
                        />
                      ))
                    : coresHere.map((id) => (
                        <ChoicePill
                          key={id}
                          label={labelFor(id, lang)}
                          dot={coreColor(id, p.scheme) ?? undefined}
                          selected={cores.includes(id)}
                          onPress={() => setCores((was) => (was.includes(id) ? was.filter((x) => x !== id) : [...was, id]))}
                        />
                      ))}
                {open === 'feelings' && starsHere ? (
                  <ChoicePill
                    label={t('shareSheet.starred')}
                    mark={<StarIcon size={14} color={p.ink} filled={starredOnly} />}
                    selected={starredOnly}
                    onPress={() => setStarredOnly(!starredOnly)}
                  />
                ) : null}
              </View>
              {open === 'dates' && custom ? (
                <DateRange value={range} first={oldest} last={today} locale={locale} onChange={setRange} />
              ) : null}
            </View>
          ) : null}
        </View>
        <View ref={help.at('preview')} collapsable={false}>
          {nothing ? (
            <Text style={[type.callout, styles.group, { color: p.inkSoft }]}>{t('share.none')}</Text>
          ) : format === 'text' ? (
            <View style={[styles.text, { backgroundColor: p.surface }]}>
              <Text style={[type.callout, { color: p.ink }]}>{message}</Text>
            </View>
          ) : file ? (
            <View style={styles.group}>
              {file.pages > 1 ? (
                <Text style={[type.footnote, { color: p.inkSoft }]}>{t('share.page', { page: 1, pages: file.pages })}</Text>
              ) : null}
              <Image
                source={{ uri: file.preview }}
                accessibilityLabel={message}
                resizeMode="contain"
                style={[styles.preview, { aspectRatio: file.ratio, borderColor: p.hair }]}
              />
            </View>
          ) : null}
        </View>
      </ScrollView>
      <View ref={help.at('send')} collapsable={false} style={[styles.footer, { borderTopColor: p.hair, paddingBottom: insets.bottom + space.md }]}>
        <View style={styles.footerColumn}>
          <Text
            accessibilityLiveRegion="polite"
            style={[type.footnote, { color: status?.failed ? p.danger : status ? p.ink : p.inkSoft }]}
          >
            {status?.text ?? t(format === 'text' || nothing || file ? 'shareSheet.privacy' : 'shareSheet.preparing')}
          </Text>
          <PillButton
            label={t(opensShareSheet() ? 'shareSheet.share' : 'shareSheet.download')}
            onPress={() => void send()}
            disabled={nothing || (format !== 'text' && !file)}
          />
        </View>
      </View>
      {help.layer}
    </View>
  );
}

/** "Peaceful 3, Grateful 2", for two check-ins or more. Counts of what was named, and nothing beyond that. */
function summaryOf(checkIns: readonly CheckIn[], lang: Lang, t: FormatCheckInsOptions['t']): string[] {
  if (checkIns.length < 2) return [];
  const { feelings, signals } = tallies(checkIns);
  const list = (items: Tally[]) => {
    const names = items.slice(0, MOST).map((x) => `${labelFor(x.id, lang)}\u00a0(${x.count})`).join(', ');
    return items.length > MOST ? t('share.andMore', { list: names, count: items.length - MOST }) : names;
  };
  return [
    t('history.checkInCount', { count: checkIns.length }),
    t('share.feelings', { list: list(feelings) }),
    t('share.signals', { list: list(signals) }),
  ];
}

const styles = StyleSheet.create({
  sheet: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  headerButton: { minHeight: HIT, justifyContent: 'center', paddingHorizontal: space.sm },
  content: { paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl, maxWidth: 560, width: '100%', alignSelf: 'center' },
  group: { marginTop: space.lg, gap: space.sm },
  open: { borderRadius: radius.cell, padding: space.md, gap: space.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: bubble.gap, rowGap: bubble.rowGap },
  preview: { width: '100%', borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: radius.cell },
  text: { marginTop: space.lg, borderRadius: radius.cell, padding: space.lg },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingHorizontal: space.xl },
  footerColumn: { width: '100%', maxWidth: 560 - space.xl * 2, alignSelf: 'center', gap: space.sm },
});
