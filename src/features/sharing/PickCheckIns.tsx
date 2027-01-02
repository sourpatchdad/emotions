import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { feelingsOf, sensationsOf, type CheckIn } from '../../domain/checkIn';
import { nameOf } from '../../domain/vocabulary';
import { dayFormat } from '../../i18n/dayFormat';
import { upperFirst, useLang } from '../../i18n/useLang';
import { PillButton } from '../../ui/PillButton';
import { CheckRow } from './rows';

type Props = {
  checkIns: readonly CheckIn[];
  /** Ids the person took out. */
  removed: ReadonlySet<string>;
  onChange: (removed: ReadonlySet<string>) => void;
};

/** Rows drawn at a time. Someone can have thousands of check-ins. */
const STEP = 40;

/** Every check-in that would go, each with a mark to take it out. */
export function PickCheckIns({ checkIns, removed, onChange }: Props) {
  const { t, lang, locale } = useLang();
  const [limit, setLimit] = useState(STEP);
  const [day, time] = useMemo(
    () => [
      dayFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
      new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }),
    ],
    [locale],
  );
  const some = checkIns.some((c) => !removed.has(c.id));

  const toggle = (id: string) => {
    const next = new Set(removed);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  };

  const toggleAll = () => {
    const next = new Set(removed);
    for (const { id } of checkIns) {
      if (some) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  };

  return (
    <View>
      <PillButton
        variant="text"
        label={t(some ? 'shareSheet.chooseNone' : 'shareSheet.chooseAll')}
        onPress={toggleAll}
        style={{ alignSelf: 'flex-start' }}
      />
      {checkIns.slice(0, limit).map((c) => {
        const at = new Date(c.createdAt);
        const names = [...feelingsOf(c), ...sensationsOf(c)].map((id) => nameOf(id, lang)).join(', ');
        return (
          <CheckRow
            key={c.id}
            label={`${upperFirst(day.format(at), locale)}, ${c.allDay ? t('context.allDay') : time.format(at)}`}
            detail={names || (c.what ?? undefined)}
            on={!removed.has(c.id)}
            onPress={() => toggle(c.id)}
          />
        );
      })}
      {checkIns.length > limit ? (
        <PillButton variant="outline" label={t('shareSheet.showMore')} onPress={() => setLimit(limit + STEP)} style={{ alignSelf: 'center' }} />
      ) : null}
    </View>
  );
}
