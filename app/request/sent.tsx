import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { Body, Button } from '../../src/components/ui';
import { colors, font, spacing } from '../../src/theme';
import { t } from '../../src/i18n';

export default function RequestSent() {
  const { name } = useLocalSearchParams<{ name: string }>();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, backgroundColor: colors.background }}>
      <Ionicons name="checkmark-circle" size={84} color={colors.success} />
      <Text style={font.h1}>{t('request_sent.request_sent')}</Text>
      <Body style={{ textAlign: 'center' }}>
        {name} {t('request_sent.will_reply_with_a_price')}</Body>
      <Button title={t('request_sent.view_my_requests')} style={{ alignSelf: 'stretch', marginTop: spacing.lg }} onPress={() => router.replace('/requests')} />
      <Button title={t('request_sent.back_to_explore')} variant="ghost" onPress={() => router.dismissTo('/explore')} />
    </View>
  );
}
