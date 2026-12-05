import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Text, View } from 'react-native';
import { t } from '../i18n';
import { colors, font, radius, spacing } from '../theme';
import { Button } from './ui';

/** Shown to a page's owner while their gallery is empty (visitors see no gallery at all). */
export function AddPhotosPrompt({ onPress, style }: { onPress: () => void; style?: object }) {
  return (
    <View style={[{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, alignItems: 'center', gap: spacing.sm }, style]}>
      <Ionicons name="images-outline" size={36} color={colors.primary} />
      <Text style={[font.h3, { textAlign: 'center' }]}>{t('c_photos.add_first_title')}</Text>
      <Text style={[font.body, { color: colors.textMuted, textAlign: 'center' }]}>{t('c_photos.add_first_text')}</Text>
      <Button title={t('c_photos.add_photos')} icon="add" onPress={onPress} />
    </View>
  );
}
