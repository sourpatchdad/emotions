import React, { memo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Palette } from '../../theme';
import { SegmentToggle } from '../../ui/SegmentToggle';

export type HistoryView = 'day' | 'month';

type Props = {
  palette: Palette;
  value: HistoryView;
  onChange: (view: HistoryView) => void;
};

/** Day / Month switch above the calendar: a week strip with one day, or the month in color. */
function ViewToggle(props: Props) {
  const { t } = useTranslation();
  return (
    <SegmentToggle
      {...props}
      label={t('history.viewLabel')}
      options={[
        { key: 'day', label: t('history.viewDay') },
        { key: 'month', label: t('history.viewMonth') },
      ]}
    />
  );
}

export default memo(ViewToggle);
