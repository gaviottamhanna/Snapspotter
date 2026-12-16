import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Linking, Text, View, useWindowDimensions } from 'react-native';
import { Photo } from '../../src/components/Photo';
import { Body, Button, Empty, Muted, Screen } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { publicGems } from '../../src/lib/gems';
import { colors, font, radius, spacing } from '../../src/theme';

/** An approved Hidden Gem from a visitor (owner, 16 Dec 2026): photo, place, description and who took it. */
export default function GemPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const q = useQuery({ queryKey: ['public-gems'], queryFn: publicGems });
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  const g = (q.data ?? []).find((x) => x.id === id);
  if (!g) return <Empty icon="diamond-outline" title={t('model.not_found')} />;
  const where = [g.location, g.region ? tOpt(g.region) : ''].filter(Boolean).join(' · ');
  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: g.title }} />
      <Photo uri={g.photoUrl} style={{ width: '100%', height: width * 1.1, borderRadius: radius.lg, backgroundColor: colors.surface }} />
      <View style={{ gap: 4, marginTop: spacing.md }}>
        <Text style={font.h2}>{g.title}</Text>
        {where ? <Muted>{where}</Muted> : null}
        <Muted>{t('gems.shared_gem', { name: g.creditName })}</Muted>
      </View>
      {g.description ? <Body style={{ marginTop: spacing.md }}>{g.description}</Body> : null}
      <Button
        title={t('gems.open_maps')}
        icon="map-outline"
        variant="secondary"
        style={{ marginTop: spacing.lg }}
        onPress={() => void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([g.title, g.location, g.region, 'Lebanon'].filter(Boolean).join(', '))}`)}
      />
    </Screen>
  );
}
