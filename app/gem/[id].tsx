import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Photo } from '../../src/components/Photo';
import { PhotoViewer } from '../../src/components/PhotoViewer';
import { Body, Button, Empty, Muted, Screen } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { publicGems } from '../../src/lib/gems';
import { colors, font, radius, spacing } from '../../src/theme';

/** An approved Hidden Gem from a visitor (owner, 16 Dec 2026): photo, place, description and who took it. */
export default function GemPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const q = useQuery({ queryKey: ['public-gems'], queryFn: publicGems });
  const [viewing, setViewing] = useState(false);
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;
  const g = (q.data ?? []).find((x) => x.id === id);
  if (!g) return <Empty icon="diamond-outline" title={t('model.not_found')} />;
  const where = [g.location, g.region ? tOpt(g.region) : ''].filter(Boolean).join(' · ');
  return (
    <Screen edges={[]}>
      <Stack.Screen options={{ title: g.title }} />
      {/* Owner (18 Dec 2026): tapping the photo opens it full screen. */}
      <Pressable onPress={() => setViewing(true)} accessibilityRole="imagebutton" accessibilityLabel={t('gems.view_photo')}>
        <Photo uri={g.photoUrl} style={{ width: '100%', height: width * 1.1, borderRadius: radius.lg, backgroundColor: colors.surface }} />
        <View style={{ position: 'absolute', right: 12, bottom: 12, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 16, padding: 6 }}>
          <Ionicons name="expand-outline" size={18} color="#fff" />
        </View>
      </Pressable>
      {viewing ? <PhotoViewer images={[g.photoUrl]} start={0} onClose={() => setViewing(false)} /> : null}
      <View style={{ gap: 4, marginTop: spacing.md }}>
        <Text style={font.h2}>{g.title}</Text>
        {where ? <Muted>{where}</Muted> : null}
        <Muted>{t('gems.shared_gem', { name: g.creditName })}</Muted>
      </View>
      {g.description ? <Body style={{ marginTop: spacing.md }}>{g.description}</Body> : null}
      <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <Detail icon="navigate-outline" label={t('gems.how_to_get')} text={g.howToGet} />
        <Detail icon="sunny-outline" label={t('gems.best_time')} text={g.bestTime} />
        <Detail icon="ticket-outline" label={t('gems.entry')} text={g.entry ? (g.entry === 'paid' && g.entryFee ? `${t('gems.entry_paid')} · ${g.entryFee}` : t(`gems.entry_${g.entry}`)) : ''} />
        <Detail icon="car-outline" label={t('gems.parking')} text={g.parking ? t(`gems.parking_${g.parking}`) : ''} />
        <Detail icon="bulb-outline" label={t('gems.tips')} text={g.tips} />
      </View>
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

function Detail({ icon, label, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; text: string }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
      <Ionicons name={icon} size={18} color={colors.primary} style={{ marginTop: 2 }} />
      <View style={{ flex: 1 }}>
        <Text style={font.label}>{label}</Text>
        <Body>{text}</Body>
      </View>
    </View>
  );
}
