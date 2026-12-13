import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, Chip, Empty, Muted } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { SALE_ERAS, listSalePhotos, type SaleEra } from '../../src/lib/market';
import { useProtectedScreen } from '../../src/lib/protect';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

/** Photos for sale (owner's decision, 9 Dec 2026): marked previews only; buying is agreed on WhatsApp. */
export default function Sales() {
  const store = useStore();
  const { width } = useWindowDimensions();
  const list = useQuery({ queryKey: ['sale-photos'], queryFn: listSalePhotos });
  // Owner (13 Dec 2026): two categories, new photos and old photos.
  const [era, setEra] = useState<SaleEra>('new');
  const photos = (list.data ?? []).filter((p) => p.era === era);
  useProtectedScreen(photos.map((p) => p.id));
  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;
  const nameOf = (kind: string, id: string) =>
    (kind === 'studio' ? store.studios.find((s) => s.id === id)?.name : store.photographers.find((p) => p.id === id)?.name) ?? '';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.lg }}
      refreshControl={<RefreshControl refreshing={list.isFetching} onRefresh={() => void list.refetch()} />}
    >
      <Muted style={{ marginBottom: spacing.md }}>{t('sales.intro')}</Muted>
      {store.photographer || store.studio ? (
        <Button title={t('sales.sell_your_photos')} variant="secondary" icon="pricetag-outline" onPress={() => router.push('/pro/sales')} style={{ marginBottom: spacing.lg }} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }}>
        {SALE_ERAS.map((k) => (
          <Chip key={k} icon={k === 'old' ? 'hourglass-outline' : 'sparkles-outline'} label={t(`sales.era_${k}_list`)} selected={era === k} onPress={() => setEra(k)} />
        ))}
      </View>
      {list.isError ? (
        <Empty icon="cloud-offline-outline" title={t('jobs.not_loaded')} action={<Button title={t('jobs.try_again')} small onPress={() => void list.refetch()} />} />
      ) : photos.length === 0 && !list.isLoading ? (
        <Empty icon="images-outline" title={t('sales.none')} text={t('sales.none_text')} />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {photos.map((p) => (
            <Pressable key={p.id} style={{ width: tile }} onPress={() => router.push(`/sales/${p.id}`)}>
              <Photo uri={p.previewUrl!} style={{ width: tile, height: tile, borderRadius: radius.md, backgroundColor: colors.surface }} />
              {p.status === 'sold' ? (
                <View style={{ position: 'absolute', top: 8, start: 8 }}>
                  <Badge label={t('sales.sold')} color={colors.text} />
                </View>
              ) : null}
              <Text style={[font.label, { marginTop: 4 }]} numberOfLines={1}>{p.title || nameOf(p.pageKind, p.pageId)}</Text>
              <Muted numberOfLines={1}>{p.priceUsd != null ? `$${p.priceUsd}` : t('sales.ask_price')}</Muted>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
