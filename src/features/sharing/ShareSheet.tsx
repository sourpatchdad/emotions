import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { getLocales } from 'expo-localization';
import { News } from '../../ui/News';
import { feelingsOf, type CheckIn } from '../../domain/checkIn';
import { dayKey, dayKeyOfIso, shiftDays, weekStartFor } from '../../domain/dates';
import { FAMILIES, familyOf, nameOf } from '../../domain/vocabulary';
import { upperFirst, useLang } from '../../i18n/useLang';
import { useCheckIns } from '../../storage';
import { HIT, radius, space, type, usePalette } from '../../theme';
import { ChoicePill } from '../../ui/ChoicePill';
import { DateRange, type Range } from '../../ui/DateRange';
import { PillButton } from '../../ui/PillButton';
import { Swap } from '../../ui/Swap';
import { useFrame } from '../../ui/layout';
import { Sheet } from '../../ui/Sheet';
import { feelingColor } from '../wheel/wheelColors';
import { Easel } from './Easel';
import { FIELDS, LOOKS, TO_START, contentsOf, fileNameOf, heldBack, type Look } from './contents';
import { formatText } from './formatCheckIns';
import { lastSharedDay, rememberShare } from './lastShared';
import { PickCheckIns } from './PickCheckIns';
import { FORMATS, opensShareSheet, sendText, type Format } from './reportFile';
import { CheckRow, ChoiceRow, Pills } from './rows';
import { PERIODS, daysOf, narrow, type Period } from './select';
import { FilePreview, TextPreview } from './SharePreview';
import { useReportFile } from './useReportFile';

type Props = {
  visible: boolean;
  /** The check-ins the journal is showing. Without them the person picks a period. */
  ids?: readonly string[];
  /** What those are, in words, such as the filter in use. */
  what?: string;
  /** One check-in exactly as its page shows it. `unsaved` when some of that is not saved. */
  only?: { checkIn: CheckIn; unsaved: boolean };
  onClose: () => void;
};

/** More days than this start as a PDF, or as text where there is none: one picture of them would be too long to read. */
const PICTURE_DAYS = 7;
const LONG = FORMATS.includes('pdf') ? 'pdf' : 'text';
const EVERY_OFF = Object.fromEntries(FIELDS.map((f) => [f, false])) as typeof TO_START;
const OPENING_MAX = 500;

/** Decide what goes and how it looks, see exactly that, then hand it to the share sheet or download it. */
export function ShareSheet({ visible, ...rest }: Props) {
  // Mounted only while open, so nothing is remembered and no file is made behind a closed page. In a browser it fades away first.
  const [held, setHeld] = useState<{ rest: typeof rest; visit: number } | null>(null);
  const [was, setWas] = useState(false);
  if (was !== visible) {
    setWas(visible);
    if (visible) setHeld({ rest, visit: (held?.visit ?? 0) + 1 });
  }
  if (visible) return <OpenSheet key={held?.visit} open {...rest} />;
  return held && Platform.OS === 'web' ? <OpenSheet key={held.visit} open={false} {...held.rest} onGone={() => setHeld(null)} /> : null;
}

/** Kinds of detail inside a sentence: "dates, feelings, body sensations". */
const inWords = (names: readonly string[]) => names.map((name) => name.charAt(0).toLowerCase() + name.slice(1)).join(', ');

function OpenSheet({ open: shown, ids, what, only, onClose, onGone }: Omit<Props, 'visible'> & { open: boolean; onGone?: () => void }) {
  const p = usePalette();
  const { t, lang, locale } = useLang();
  const { checkIns: live } = useCheckIns();
  // What is shared is a copy from when this page opened. Another tab cannot change it between the
  // preview and the tap.
  const [all, setAll] = useState<readonly CheckIn[]>(() => (only ? [only.checkIn] : live));
  const [given] = useState(() => (only ? new Set([only.checkIn.id]) : ids ? new Set(ids) : null));
  const [today] = useState(() => dayKey(new Date()));
  const [lastShared] = useState(lastSharedDay);
  const oldest = all.length > 0 ? dayKeyOfIso(all[all.length - 1].createdAt) : today;
  const [chosen, setChosen] = useState<Range>(() => {
    const from = shiftDays(today, -29);
    return { from: from < oldest ? oldest : from, to: today };
  });
  const daysIn = (period: Period) =>
    daysOf(period, { today, weekStart: weekStartFor(lang, getLocales()[0]?.regionCode), lastShared, chosen });
  // Opens on the shortest period with something in it.
  const [period, setPeriod] = useState<Period>(() => {
    const newest = all.length > 0 ? dayKeyOfIso(all[0].createdAt) : '';
    return (['week', 'month'] as const).find((x) => newest >= daysIn(x).from!) ?? 'all';
  });
  const [starred, setStarred] = useState(false);
  const [families, setFamilies] = useState<readonly string[]>([]);
  const [removed, setRemoved] = useState<ReadonlySet<string>>(() => new Set());
  const [fields, setFields] = useState(TO_START);
  const { tablet } = useFrame();
  const [summary, setSummary] = useState(false);
  const [look, setLook] = useState<Look>('light');
  const [body, setBody] = useState(false);
  const [opening, setOpening] = useState('');
  const [pickedFormat, setFormat] = useState<Format | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [status, setStatus] = useState<{ text: string; failed?: boolean } | null>(null);
  const [sending, setSending] = useState(false);

  const { from, to } = daysIn(period);
  const inPeriod = useMemo(
    () => (given ? all.filter((c) => given.has(c.id)) : narrow(all, { from, to, starred: false, families: [] }, lang)),
    [all, given, from, to, lang],
  );
  const offered = useMemo(
    () => (given ? inPeriod : narrow(inPeriod, { starred, families }, lang)),
    [inPeriod, given, starred, families, lang],
  );
  const picked = useMemo(() => offered.filter((c) => !removed.has(c.id)), [offered, removed]);
  /** Something in it was changed or deleted since, somewhere else. */
  const older = useMemo(() => {
    if (only?.unsaved || live === all) return false;
    const now = new Map(live.map((c) => [c.id, c]));
    const then = new Map(all.map((c) => [c.id, c]));
    return picked.some(({ id }) => now.get(id) !== then.get(id) && JSON.stringify(now.get(id)) !== JSON.stringify(then.get(id)));
  }, [all, live, picked, only]);
  const chosenContents = useMemo(
    () => contentsOf(picked, { fields, summary, body, look, lang, locale, t }),
    [picked, fields, summary, body, look, lang, locale, t],
  );
  // Laid on top, so typing does not write out every check-in again.
  const contents = useMemo(() => ({ ...chosenContents, opening: opening.trim() || null }), [chosenContents, opening]);

  // One already chosen keeps its place when a change of period leaves none of it.
  const here = useMemo(() => {
    const ids = new Set([...families, ...inPeriod.flatMap(feelingsOf).map((id) => familyOf(id)?.id)]);
    return FAMILIES.filter((f) => ids.has(f.id));
  }, [inPeriod, families]);
  const hasStars = useMemo(() => starred || inPeriod.some((c) => c.starred), [inPeriod, starred]);

  const spread = useMemo(() => new Set(picked.map((c) => dayKeyOfIso(c.createdAt))).size, [picked]);
  const format = pickedFormat ?? (spread > PICTURE_DAYS ? LONG : FORMATS[0]);
  const text = useMemo(() => (format === 'text' ? formatText(contents, t) : ''), [format, contents, t]);
  const made = useReportFile(format, contents, t);
  const ready = contents.count > 0 && (format === 'text' || !!made?.file);
  const leftOut = picked.length - contents.count;

  // eslint-disable-next-line react-hooks/set-state-in-effect -- what was sent is no longer what is shown
  useEffect(() => setStatus(null), [contents, format]);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => void (isOpen.current = false);
  }, []);

  const send = async () => {
    setStatus(null);
    setSending(true);
    try {
      const result = await (format === 'text' ? sendText(fileNameOf(contents, t), text) : made!.file!.send());
      rememberShare(result, !given, today);
      if (!isOpen.current) return;
      if (result === 'shared') onClose();
      if (result === 'downloaded') setStatus({ text: t('shareSheet.downloaded') });
    } catch {
      setStatus({ text: t('shareSheet.failed'), failed: true });
    }
    setSending(false);
  };

  const row = (key: string, value: string, children: React.ReactNode) => (
    <ChoiceRow label={t(`shareSheet.${key}`)} value={value} open={open === key} onToggle={() => setOpen(open === key ? null : key)}>
      {children}
    </ChoiceRow>
  );
  /** Always in sight under its name, where there is little else to decide. */
  const group = (key: string, children: React.ReactNode) => (
    <View role="group" aria-label={t(`shareSheet.${key}`)} style={[styles.group, { borderTopColor: p.hair }]}>
      <Text style={[type.body, { color: p.ink }]}>{t(`shareSheet.${key}`)}</Text>
      {children}
    </View>
  );
  const named = (list: readonly (typeof FIELDS)[number][]) => inWords(list.map((f) => t(`shareSheet.fields.${f}`)));
  const on = FIELDS.filter((f) => fields[f]);
  const back = heldBack(picked, fields);
  const problem = made?.problem === 'tooLong' && LONG === 'text' ? 'tooLongForText' : made?.problem;

  // One check-in offers only what it holds.
  const offers = only ? FIELDS.filter((f) => heldBack(all, EVERY_OFF).includes(f)) : FIELDS;
  const includes = (
    <Pills>
      {offers.map((f) => (
        <React.Fragment key={f}>
          <ChoicePill check label={t(`shareSheet.fields.${f}`)} selected={fields[f]} onPress={() => setFields({ ...fields, [f]: !fields[f] })} />
          {/* It shows the body sensations, so it stands beside them, and without them there is none. */}
          {f === 'sensations' && format === 'picture' && contents.card && contents.card.sensations.length > 0 ? (
            <ChoicePill check label={t('shareSheet.body')} selected={body} onPress={() => setBody(!body)} />
          ) : null}
        </React.Fragment>
      ))}
    </Pills>
  );
  const looks = (
    <Pills>
      {LOOKS.map((x) => (
        <ChoicePill key={x} label={t(`settings.look.${x}`)} selected={x === look} onPress={() => setLook(x)} />
      ))}
    </Pills>
  );
  const formats = (
    <Pills>
      {FORMATS.map((f) => (
        <ChoicePill key={f} label={t(`shareSheet.${f}`)} selected={f === format} onPress={() => setFormat(f)} />
      ))}
    </Pills>
  );
  const waits = contents.count === 0 || !!problem || (format !== 'text' && !made);
  const preview = (
    <>
      {older ? (
        <View style={styles.older}>
          <Text accessibilityLiveRegion="polite" style={[type.callout, { color: p.ink }]}>
            {t('shareSheet.older')}
          </Text>
          <PillButton variant="outline" label={t('shareSheet.showNewest')} onPress={() => setAll(live)} />
        </View>
      ) : null}
      {back.length > 0 && picked.length > 0 && !only ? (
        <Text style={[type.footnote, styles.leftOut, { color: p.inkSoft }]}>{t('shareSheet.heldBack', { list: named(back) })}</Text>
      ) : null}
      {leftOut > 0 && contents.count > 0 ? (
        <Text style={[type.footnote, styles.leftOut, { color: p.inkSoft }]}>{t('shareSheet.leftOut', { count: leftOut })}</Text>
      ) : null}
      <Swap id={waits ? (problem ?? String(contents.count === 0)) : format === 'text' ? 'text' : made!.file!.pages[0].uri}>
        {waits ? (
          // As tall as the picture was, so a change of what goes does not move what is under it.
          <View style={only && !problem ? styles.waiting : null}>
            {problem && contents.count > 0 ? (
              <News style={[type.callout, { color: p.danger }]}>{t(`shareSheet.${problem}`)}</News>
            ) : (
              <Text accessibilityLiveRegion="polite" style={[type.callout, { color: problem ? p.danger : p.inkSoft }]}>
                {t(`shareSheet.${contents.count > 0 ? 'preparing' : offered.length === 0 ? 'none' : 'nothing'}`)}
              </Text>
            )}
          </View>
        ) : format === 'text' ? (
          <TextPreview text={text} />
        ) : (
          <FilePreview key={made!.file!.pages[0].uri} file={made!.file!} />
        )}
      </Swap>
    </>
  );

  return (
    <>
    <Easel />
    <Sheet
      visible={shown}
      broad={tablet && !!only}
      onClose={onClose}
      onGone={onGone}
      title={t(only ? 'shareSheet.titleOne' : 'shareSheet.title')}
      footer={
        <>
          {status ? (
            <News style={[type.callout, { color: status.failed ? p.danger : p.ink }]}>{status.text}</News>
          ) : null}
          {contents.count > 0 ? (
            <Text style={[type.footnote, { color: p.inkSoft }]}>{t('shareSheet.privacy', { count: contents.count })}</Text>
          ) : null}
          <PillButton
            label={t(opensShareSheet(format) ? 'shareSheet.share' : 'shareSheet.download')}
            onPress={() => void send()}
            disabled={!ready || sending}
          />
        </>
      }
    >
      {only?.unsaved || ids ? (
        <Text style={[type.callout, styles.scope, { color: p.inkSoft }]}>
          {ids ? t('shareSheet.scope', { count: offered.length, what }) : t('shareSheet.scopeUnsaved')}
        </Text>
      ) : null}
      <View style={tablet && only ? styles.sides : null}>
      {only ? <View style={[styles.first, tablet && styles.side]}>{preview}</View> : null}
      <View style={tablet && only ? styles.side : null}>
      {given
        ? null
        : row(
            'period',
            t(`shareSheet.periods.${period}`),
            <>
              <Pills>
                {PERIODS.filter((x) => x !== 'sinceLast' || lastShared).map((x) => (
                  <ChoicePill key={x} label={t(`shareSheet.periods.${x}`)} selected={x === period} onPress={() => setPeriod(x)} />
                ))}
              </Pills>
              {period === 'dates' ? <DateRange value={chosen} first={oldest} last={today} locale={locale} onChange={setChosen} /> : null}
            </>,
          )}
      {!given && (here.length > 1 || families.length > 0)
        ? row(
            'feelings',
            families.length > 0 ? families.map((id) => nameOf(id, lang)).join(', ') : t('shareSheet.anyFeeling'),
            <>
              <Text style={[type.footnote, { color: p.inkSoft }]}>{t('shareSheet.feelingsHint')}</Text>
              <Pills>
                {here.map(({ id }) => (
                  <ChoicePill
                    key={id}
                    label={nameOf(id, lang)}
                    dot={feelingColor(id) ?? undefined}
                    selected={families.includes(id)}
                    onPress={() => setFamilies(families.includes(id) ? families.filter((x) => x !== id) : [...families, id])}
                  />
                ))}
              </Pills>
            </>,
          )
        : null}
      {!given && hasStars ? <CheckRow label={t('shareSheet.starred')} on={starred} onPress={() => setStarred(!starred)} /> : null}
      {offered.length > 1
        ? row(
            'checkIns',
            t('shareSheet.of', { count: picked.length, total: offered.length }),
            <PickCheckIns checkIns={offered} removed={removed} onChange={setRemoved} />,
          )
        : null}
      {only
        ? group('include', includes)
        : row('include', on.length === FIELDS.length ? t('shareSheet.everything') : upperFirst(named(on), locale) || t('shareSheet.noFields'), includes)}
      {only ? null : <CheckRow label={t('shareSheet.summary')} detail={t('shareSheet.summaryHint')} on={summary} onPress={() => setSummary(!summary)} />}
      {FORMATS.length < 2 ? null : only ? group('format', formats) : row('format', t(`shareSheet.${format}`), formats)}
      {format !== 'picture' ? null : only ? group('look', looks) : row('look', t(`settings.look.${look}`), looks)}
      <View style={[styles.opening, { borderTopColor: p.hair }]}>
        <Text style={[type.body, { color: p.ink }]}>{t('shareSheet.opening')}</Text>
        <TextInput
          accessibilityLabel={t('shareSheet.opening')}
          value={opening}
          onChangeText={setOpening}
          placeholder={t('shareSheet.openingPlaceholder')}
          placeholderTextColor={p.inkSoft}
          multiline
          numberOfLines={2}
          maxLength={OPENING_MAX}
          selectionColor={p.ink}
          cursorColor={p.ink}
          style={[type.body, styles.input, { color: p.ink, borderColor: opening ? p.ink : p.hair }]}
        />
      </View>
      </View>
      </View>
      {only ? null : (
        <>
          <Text accessibilityRole="header" aria-level={2} style={[type.headline, styles.heading, { color: p.ink }]}>
            {t('shareSheet.preview')}
          </Text>
          {preview}
        </>
      )}
    </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  sides: { flexDirection: 'row', gap: space.xxl },
  side: { flex: 1, minWidth: 0 },
  first: { marginBottom: space.lg },
  waiting: { aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  group: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, paddingBottom: space.lg, gap: space.md },
  opening: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.md, gap: space.sm },
  // The outline is the field's edge, so a browser adds no box of its own.
  input: { minHeight: HIT * 1.5, borderWidth: 1.5, borderRadius: radius.card, padding: space.md, textAlignVertical: 'top', outlineStyle: 'solid', outlineWidth: 0 },
  heading: { marginTop: space.xl, marginBottom: space.sm },
  leftOut: { marginBottom: space.sm },
  scope: { marginBottom: space.md },
  older: { alignItems: 'flex-start', gap: space.sm, marginBottom: space.md },
});
