import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlaceFeedCard, StudioCard } from '../../src/components/cards';
import { Button, ChipSelect, Muted } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { filterCount, filterLocations, isCategoryKey, placesIn, type LocationFilter } from '../../src/lib/categories';
import { heroFirst } from '../../src/lib/heroPlaces';
import { proFirst } from '../../src/lib/rating';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { LOCATION_ENVIRONMENTS, LOCATION_FEATURES, LOCATION_STYLES, LOCATION_USES, type Place, type Studio } from '../../src/types';

/** One category from "Explore by Category", with location filters (owner, 22 Dec 2026). */
export default function CategoryPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { places, studios } = useStore();
  const cat = isCategoryKey(key) ? key : null;
  const [filter, setFilter] = useState<LocationFilter>({});
  const [open, setOpen] = useState(false);
  const all = useMemo(() => (cat && cat !== 'studios' ? proFirst(heroFirst(placesIn(cat, places))) : []), [cat, places]);
  const list = useMemo(() => filterLocations(all, filter), [all, filter]);
  const count = filterCount(filter);
  const title = cat ? t(`categories.${cat}`) : '';
  const empty = <Muted style={{ textAlign: 'center', marginTop: 40 }}>{t('categories.empty')}</Muted>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title }} />
      {cat ? (
        <View style={{ flexDirection: 'row', gap: spacing.sm, margin: spacing.lg, marginBottom: 0 }}>
          <Pressable
            onPress={() => router.push({ pathname: '/map', params: { category: cat } })}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, height: 44, borderRadius: radius.pill, backgroundColor: colors.primary }}
            accessibilityRole="button"
          >
            <Ionicons name="map-outline" size={18} color={colors.white} />
            <Text style={[font.label, { color: colors.white }]}>{t('categories.show_on_map')}</Text>
          </Pressable>
          {cat !== 'studios' ? (
            <Pressable
              onPress={() => setOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, height: 44, paddingHorizontal: spacing.lg, borderRadius: radius.pill, backgroundColor: count ? colors.text : colors.surface }}
              accessibilityRole="button"
            >
              <Ionicons name="options-outline" size={18} color={count ? colors.white : colors.text} />
              <Text style={[font.label, { color: count ? colors.white : colors.text }]}>
                {t('location_details.filters')}{count ? ` (${count})` : ''}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      {cat === 'studios' ? (
        <FlatList<Studio>
          data={studios}
          keyExtractor={(s) => s.id}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}
          renderItem={({ item }) => <StudioCard s={item} />}
          ListEmptyComponent={empty}
        />
      ) : (
        <FlatList<Place>
          data={list}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ padding: spacing.lg }}
          renderItem={({ item }) => <PlaceFeedCard place={item} />}
          ListEmptyComponent={empty}
        />
      )}

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: spacing.lg }}>
            <Pressable onPress={() => setOpen(false)} hitSlop={8} accessibilityLabel={t('towns.back')}>
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
            <Text style={font.h3}>{t('location_details.filters')}</Text>
            <Pressable onPress={() => setFilter({})} hitSlop={8}>
              <Text style={[font.label, { color: colors.primary }]}>{t('location_details.clear')}</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingTop: 0, gap: spacing.lg }}>
            <Group label={t('location_details.bookable') + ' / ' + t('location_details.free_spot')}>
              <ChipSelect
                options={['bookable', 'free'] as const}
                value={filter.kind ?? null}
                onChange={(v) => setFilter({ ...filter, kind: v ?? undefined })}
                labelOf={(o) => (o === 'bookable' ? t('location_details.bookable') : t('location_details.free_spot'))}
              />
            </Group>
            <Group label={t('location_details.price_kind')}>
              <ChipSelect
                options={['free', 'hourly', 'daily'] as const}
                value={filter.price ?? null}
                onChange={(v) => setFilter({ ...filter, price: v ?? undefined })}
                labelOf={(o) => t(`location_details.price_${o}`)}
              />
            </Group>
            <Group label={t('location_details.suitable_for')}>
              <ChipSelect options={LOCATION_USES} value={filter.use ?? null} onChange={(v) => setFilter({ ...filter, use: v ?? undefined })} labelOf={(o) => t(`location_details.use_${o}`)} />
            </Group>
            <Group label={t('location_details.style')}>
              <ChipSelect options={LOCATION_STYLES} value={filter.style ?? null} onChange={(v) => setFilter({ ...filter, style: v ?? undefined })} labelOf={(o) => t(`location_details.style_${o}`)} />
            </Group>
            <Group label={t('location_details.environment')}>
              <ChipSelect
                options={LOCATION_ENVIRONMENTS.filter((e) => e !== 'both')}
                value={filter.environment ?? null}
                onChange={(v) => setFilter({ ...filter, environment: v ?? undefined })}
                labelOf={(o) => t(`location_details.env_${o}`)}
              />
            </Group>
            <Group label={t('location_details.features')}>
              <ChipSelect multi options={LOCATION_FEATURES} value={filter.features ?? []} onChange={(v) => setFilter({ ...filter, features: v })} labelOf={(o) => t(`location_details.feature_${o}`)} />
            </Group>
          </ScrollView>
          <View style={{ padding: spacing.lg }}>
            <Button title={t('location_details.show_results', { count: list.length })} onPress={() => setOpen(false)} />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View>
      <Text style={[font.label, { marginBottom: 6 }]}>{label}</Text>
      {children}
    </View>
  );
}
