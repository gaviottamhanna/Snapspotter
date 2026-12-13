import React from 'react';
import { Linking, Text } from 'react-native';
import { t } from '../i18n';
import type { PlaceImage } from '../types';
import { colors, font, spacing } from '../theme';

const open = (url: string) => () => void Linking.openURL(url);

/**
 * The credit an imported photo's licence asks for, under the photo:
 *   Commons / Pexels: "Photo: Jane Doe · CC BY-SA 4.0 · Source" (licence and source linked)
 *   Unsplash:         "Photo by Jane Doe on Unsplash" (both linked, as Unsplash requires)
 */
export function PhotoCredit({ photo }: { photo?: PlaceImage | null }) {
  // Owner uploads have no credit line.
  if (!photo?.author || !photo.license) return null;
  const credit = { ...photo, author: photo.author, license: photo.license };
  const style = [font.small, { color: colors.textMuted, paddingHorizontal: spacing.lg, paddingTop: spacing.xs }];
  const link = { color: colors.primary };
  // Shared by a SnapSpotter user and accepted by an admin (owner, 13 Dec 2026).
  if (credit.source === 'community') {
    return <Text style={style} numberOfLines={2}>{t('place_photos.credit_line', { author: credit.author })}</Text>;
  }
  if (credit.source === 'unsplash' && credit.sourceUrl) {
    const [before, after] = t('place_id.photo_unsplash', { author: '\u0000' }).split('\u0000');
    return (
      <Text style={style} numberOfLines={2}>
        {before}
        <Text style={link} onPress={open(credit.sourceUrl)} accessibilityRole="link">
          {credit.author}
        </Text>
        {after.replace('Unsplash', '')}
        <Text style={link} onPress={open('https://unsplash.com/?utm_source=snapspotter&utm_medium=referral')} accessibilityRole="link">
          Unsplash
        </Text>
      </Text>
    );
  }
  return (
    <Text style={style} numberOfLines={2}>
      {t('place_id.photo_by_author', { author: credit.author })} ·{' '}
      {credit.licenseUrl ? (
        <Text style={link} onPress={open(credit.licenseUrl)} accessibilityRole="link">
          {credit.license}
        </Text>
      ) : (
        credit.license
      )}
      {credit.sourceUrl ? (
        <>
          {' · '}
          <Text style={link} onPress={open(credit.sourceUrl)} accessibilityRole="link">
            {t('place_id.photo_source')}
          </Text>
        </>
      ) : null}
    </Text>
  );
}
