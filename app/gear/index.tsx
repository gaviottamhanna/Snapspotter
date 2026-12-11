import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, ChipSelect, Empty, Muted } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { GEAR_CATEGORIES, listGear, type GearCategory } from '../../src/lib/gear';
import { colors, font, radius, spacing } from '../../src/theme';

/** Equipment for sale (owner, 11 Dec 2026): anyone lists; buying is agreed on WhatsApp. */
export default function Gear() {
  const { width } = useWindowDimensions();
  const [cat, setCat] = useState<GearCategory | null>(null);
  const list = useQuery({ queryKey: ['gear'], queryFn: listGear });
  const items = (list.data ?? []).filter((g) => !cat || g.category === cat);
  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => void list.refetch()} />}
    >
      <Muted style={{ marginBottom: spacing.md }}>{t('gear.intro')}</Muted>
      <Button title={t('gear.sell_yours')} variant="secondary" icon="pricetag-outline" onPress={() => router.push('/gear/new')} style={{ marginBottom: spacing.md }} />
      <ChipSelect options={GEAR_CATEGORIES} value={cat} onChange={setCat} labelOf={(c) => t(`gear.cat_${c}`)} />
      <View style={{ height: spacing.md }} />
      {list.isError ? (
        <Empty icon="cloud-offline-outline" title={t('jobs.not_loaded')} action={<Button title={t('jobs.try_again')} small onPress={() => void list.refetch()} />} />
      ) : items.length === 0 && !list.isLoading ? (
        <Empty icon="camera-outline" title={t('gear.none')} text={t('gear.none_text')} />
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
                {(g.priceUsd != null ? `$${g.priceUsd}` : t('sales.ask_price')) + ' · ' + t(`gear.cond_${g.condition}`)}
              </Muted>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
