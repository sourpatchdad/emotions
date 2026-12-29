import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { figures, space, type, type Palette } from '../../theme';
import { DEPTHS, depthColor } from './dayDepth';

/**
 * Says what the depth of a day's color means. The squares are ink because the depth means
 * the same for every feeling. Each day already speaks its count, so screen readers skip this.
 */
function DepthLegend({ palette: p }: { palette: Palette }) {
  const { t } = useTranslation();
  const text = [type.caption, figures, { color: p.inkSoft }];
  return (
    <View style={styles.legend} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden aria-hidden>
      <Text style={text}>{t('history.depth')}</Text>
      <View style={styles.scale}>
        <Text style={text}>1</Text>
        {Array.from({ length: DEPTHS }, (_, i) => (
          <View key={i} style={[styles.step, { backgroundColor: depthColor(p.inkSoft, p, i + 1) }]} />
        ))}
        <Text style={text}>{`${DEPTHS}+`}</Text>
      </View>
    </View>
  );
}

export default memo(DepthLegend);

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', columnGap: space.sm },
  scale: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  step: { width: 12, height: 12, borderRadius: 2 },
});
