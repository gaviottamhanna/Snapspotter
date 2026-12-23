import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { CATEGORIES, categoryOf, placesIn, type CategoryKey } from '../lib/categories';
import { heroFirst } from '../lib/heroPlaces';
import { placeThumb } from '../lib/images';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { Photo } from './Photo';

/** Owner (22 Dec 2026, "ma habyt fara8 abyad"): a full coloured tile until a category has a photo. */
const TILE: Record<CategoryKey, string> = {
  apartments: '#2F7F33', villas: '#B8862B', studios: '#1F2A30', rooftops: '#C2643A', gardens: '#4E8A3E',
  heritage: '#8A6A1F', hotels: '#3E5C76', chalets: '#7A5236', beach: '#1E8A9E', vineyards: '#7B2D4B',
  nature: '#24622A', unique: '#5B4B8A',
};
type Item = { key: CategoryKey; image?: string; cover?: number; count: number };

/**
 * Owner (22 Dec 2026, "badi real photos"): the category's picture. It always stays (owner, 23 Dec 2026).
 * Only pictures the owner made herself with ChatGPT image generation (no internet photos).
 */
const COVERS: Partial<Record<CategoryKey, number>> = {
  apartments: require('../../assets/categories/apartments.jpg'),
  gardens: require('../../assets/categories/gardens.jpg'),
  villas: require('../../assets/categories/villas.jpg'),
  rooftops: require('../../assets/categories/rooftops.jpg'),
  hotels: require('../../assets/categories/hotels.jpg'),
  chalets: require('../../assets/categories/chalets.jpg'),
  vineyards: require('../../assets/categories/vineyards.jpg'),
  unique: require('../../assets/categories/unique.jpg'),
};
/** With a photo first, then with something in it, then empty (stable, so the owner's order stays). */
const rank = (x: Item) => (x.image || x.cover ? 2 : x.count > 0 ? 1 : 0);

/** Every category (owner's list), with a photo from one of its own places or studios; ones with something in them first. */
function useCategoryItems(): Item[] {
  const { places, studios } = useStore();
  return useMemo(
    () =>
      // Owner (22 Dec 2026): no Studios here, they have their own section.
      CATEGORIES.filter((c) => c.key !== 'studios').map((c) => {
        if (c.key === 'studios') return { key: c.key, image: studios.find((s) => s.images[0])?.images[0], count: studios.length };
        const list = heroFirst(placesIn(c.key, places));
        const withPhoto = list.find((p) => p.images[0]);
        return { key: c.key, image: withPhoto ? placeThumb(withPhoto.images[0]) : undefined, cover: COVERS[c.key], count: list.length };
      // Owner (23 Dec 2026): Heritage & History comes first.
      }).sort((a, b) => Number(b.key === 'heritage') - Number(a.key === 'heritage') || rank(b) - rank(a)),
    [places, studios],
  );
}

function Card({ item, size }: { item: Item; size: number }) {
  return (
    <Pressable onPress={() => router.push(`/category/${item.key}`)} style={{ width: size }} accessibilityRole="button" accessibilityLabel={t(`categories.${item.key}`)}>
      {/* Owner (23 Dec 2026): the chosen cover always stays, even when places with photos are added. */}
      {item.cover ? (
        <Image source={item.cover} style={{ width: size, height: size, borderRadius: radius.lg, backgroundColor: colors.surface }} />
      ) : item.image ? (
        <Photo uri={item.image} thumb style={{ width: size, height: size, borderRadius: radius.lg, backgroundColor: colors.surface }} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: radius.lg, backgroundColor: TILE[item.key], alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={categoryOf(item.key).icon} size={size / 2.6} color="#FFFFFF" />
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
