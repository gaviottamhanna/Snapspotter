import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, ChipSelect, Empty, Muted } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { FRAME_CATEGORIES, GEAR_CATEGORIES, gearDeal, gearPrice, listGear, type GearCategory } from '../../src/lib/gear';
import { colors, font, radius, spacing } from '../../src/theme';

/** Equipment for sale (owner, 11 Dec 2026) or for rent (12 Dec 2026): anyone lists; the deal is agreed on WhatsApp. */
export default function Gear() {
  const { width } = useWindowDimensions();
  const deal = gearDeal(useLocalSearchParams<{ deal?: string }>().deal);
  const rent = deal === 'rent';
  const frame = deal === 'frame';
  const k = (key: string, gearKey: string) => (frame ? `frames.${key}` : rent ? `gear_rent.${key}` : `gear.${gearKey}`);
  const [cat, setCat] = useState<GearCategory | null>(null);
  const list = useQuery({ queryKey: ['gear', deal], queryFn: () => listGear(deal) });
  const items = (list.data ?? []).filter((g) => !cat || g.category === cat);
  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => void list.refetch()} />}
    >
      {rent || frame ? <Stack.Screen options={{ title: t(frame ? 'frames.title' : '_layout.gear_rent') }} /> : null}
      <Muted style={{ marginBottom: spacing.md }}>{t(k('intro', 'intro'))}</Muted>
      <Button
        title={t(frame ? 'frames.sell_yours' : rent ? 'gear_rent.rent_yours' : 'gear.sell_yours')}
        variant="secondary"
        icon={frame ? 'easel-outline' : rent ? 'time-outline' : 'pricetag-outline'}
        onPress={() => router.push(frame ? '/gear/new?deal=frame' : rent ? '/gear/new?deal=rent' : '/gear/new')} style={{ marginBottom: spacing.md }} />
      <ChipSelect options={frame ? FRAME_CATEGORIES : GEAR_CATEGORIES} value={cat} onChange={setCat} labelOf={(c) => t(`gear.cat_${c}`)} />
      <View style={{ height: spacing.md }} />
      {list.isError ? (
        <Empty icon="cloud-offline-outline" title={t('jobs.not_loaded')} action={<Button title={t('jobs.try_again')} small onPress={() => void list.refetch()} />} />
      ) : items.length === 0 && !list.isLoading ? (
        <Empty icon={frame ? 'easel-outline' : 'camera-outline'} title={t(k('none', 'none'))} text={t(k('none_text', 'none_text'))} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {items.map((g) => (
            <Pressable key={g.id} style={{ width: tile }} onPress={() => router.push(`/gear/${g.id}`)} accessibilityRole="button">
              <Photo uri={g.thumbUrl ?? g.photos[0]} style={{ width: tile, height: tile, borderRadius: radius.md, backgroundColor: colors.surface }} />
              {g.status === 'sold' ? (
                <View style={{ position: 'absolute', top: 8, start: 8 }}>
                  <Badge label={t('sales.sold')} color={colors.text} />
                </View>
              ) : null}
              <Text style={[font.label, { marginTop: 4 }]} numberOfLines={1}>{g.title}</Text>
              <Muted numberOfLines={1}>
                {gearPrice(g) + ' · ' + (frame ? g.sizeText || t(`gear.cat_${g.category}`) : t(`gear.cond_${g.condition}`))}
              </Muted>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
