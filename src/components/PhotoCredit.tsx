import React from 'react';
import { Linking, Text } from 'react-native';
import { t } from '../i18n';
import type { PhotoCredit as Credit } from '../types';
import { colors, font, spacing } from '../theme';

/** "Photo: Jane Doe · CC BY-SA 4.0 · Source" under an imported photo, as its licence requires. */
export function PhotoCredit({ credit }: { credit?: Credit | null }) {
  if (!credit) return null;
  return (
    <Text style={[font.small, { color: colors.textMuted, paddingHorizontal: spacing.lg, paddingTop: spacing.xs }]} numberOfLines={2}>
      {t('place_id.photo_by', { author: credit.author, license: credit.license })} ·{' '}
      <Text style={{ color: colors.primary }} onPress={() => void Linking.openURL(credit.sourceUrl)} accessibilityRole="link">
        {t('place_id.photo_source')}
      </Text>
    </Text>
  );
}
