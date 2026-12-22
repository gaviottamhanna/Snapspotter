import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { PlaceFeedCard, StudioCard } from '../../src/components/cards';
import { Muted } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { isCategoryKey, placesIn } from '../../src/lib/categories';
import { heroFirst } from '../../src/lib/heroPlaces';
import { proFirst } from '../../src/lib/rating';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { Place, Studio } from '../../src/types';

/** One category from "Explore by Category" (owner, 22 Dec 2026). */
export default function CategoryPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { places, studios } = useStore();
  const cat = isCategoryKey(key) ? key : null;
  const list = useMemo(() => (cat && cat !== 'studios' ? proFirst(heroFirst(placesIn(cat, places))) : []), [cat, places]);
  const title = cat ? t(`categories.${cat}`) : '';
  const empty = <Muted style={{ textAlign: 'center', marginTop: 40 }}>{t('categories.empty')}</Muted>;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title }} />
      {cat ? (
        <Pressable
          onPress={() => router.push({ pathname: '/map', params: { category: cat } })}
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, margin: spacing.lg, marginBottom: 0, height: 44, borderRadius: radius.pill, backgroundColor: colors.primary }}
          accessibilityRole="button"
        >
          <Ionicons name="map-outline" size={18} color={colors.white} />
          <Text style={[font.label, { color: colors.white }]}>{t('categories.show_on_map')}</Text>
        </Pressable>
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
    </View>
  );
}
