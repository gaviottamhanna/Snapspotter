import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { CATEGORIES, categoryOf, placesIn, type CategoryKey } from '../lib/categories';
import { heroFirst } from '../lib/heroPlaces';
import { placeThumb } from '../lib/images';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { Photo } from './Photo';

type Item = { key: CategoryKey; image?: string; count: number };
/** With a photo first, then with something in it, then empty (stable, so the owner's order stays). */
const rank = (x: Item) => (x.image ? 2 : x.count > 0 ? 1 : 0);

/** Every category (owner's list), with a photo from one of its own places or studios; ones with something in them first. */
function useCategoryItems(): Item[] {
  const { places, studios } = useStore();
  return useMemo(
    () =>
      CATEGORIES.map((c) => {
        if (c.key === 'studios') return { key: c.key, image: studios.find((s) => s.images[0])?.images[0], count: studios.length };
        const list = heroFirst(placesIn(c.key, places));
        const withPhoto = list.find((p) => p.images[0]);
        return { key: c.key, image: withPhoto ? placeThumb(withPhoto.images[0]) : undefined, count: list.length };
      }).sort((a, b) => rank(b) - rank(a)),
    [places, studios],
  );
}

function Card({ item, size }: { item: Item; size: number }) {
  return (
    <Pressable onPress={() => router.push(`/category/${item.key}`)} style={{ width: size }} accessibilityRole="button" accessibilityLabel={t(`categories.${item.key}`)}>
      {item.image ? (
        <Photo uri={item.image} thumb style={{ width: size, height: size, borderRadius: radius.lg, backgroundColor: colors.surface }} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: radius.lg, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={categoryOf(item.key).icon} size={size / 3} color={colors.primary} />
        </View>
      )}
      <Text style={[font.label, { marginTop: 6, textAlign: 'center' }]} numberOfLines={1}>
        {t(`categories.${item.key}`)}
      </Text>
    </Pressable>
  );
}

/** The row on Explore, between Featured and Hidden Gems (owner, 22 Dec 2026). */
export function ExploreCategories() {
  const items = useCategoryItems();
  if (!items.length) return null;
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
        <Text style={font.h3}>{t('categories.title')}</Text>
        <Pressable onPress={() => router.push('/categories')} hitSlop={8}>
          <Text style={[font.label, { color: colors.primary }]}>{t('categories.see_all')}</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.md }}>
        {items.map((it) => (
          <Card key={it.key} item={it} size={120} />
        ))}
      </ScrollView>
    </View>
  );
}

/** Every category, two by two ("See all"). */
export function CategoryGrid() {
  const items = useCategoryItems();
  const { width } = useWindowDimensions();
  const size = Math.floor((Math.min(width, 600) - spacing.lg * 2 - spacing.md) / 2);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
      {items.map((it) => (
        <Card key={it.key} item={it} size={size} />
      ))}
    </View>
  );
}
