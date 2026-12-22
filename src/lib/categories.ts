import type { Ionicons } from '@expo/vector-icons';
import type React from 'react';
import type { Place, PlaceType } from '../types';

/**
 * "Explore by Category" (owner, 22 Dec 2026): a row between Featured and Hidden Gems; each opens its
 * own page, and the same categories are the map's filters. Studios are studio pages, not places.
 * Cafés are in (owner's list); restaurants are not ("I don't want Restaurants").
 */
export type CategoryKey =
  | 'apartments' | 'villas' | 'studios' | 'rooftops' | 'gardens' | 'heritage' | 'hotels'
  | 'chalets' | 'cafes' | 'beach' | 'vineyards' | 'nature' | 'unique';

type Icon = React.ComponentProps<typeof Ionicons>['name'];

export const CATEGORIES: readonly { key: CategoryKey; types?: readonly PlaceType[]; icon: Icon }[] = [
  { key: 'apartments', types: ['Apartment'], icon: 'bed-outline' },
  { key: 'villas', types: ['Villa'], icon: 'home-outline' },
  { key: 'studios', icon: 'business-outline' },
  { key: 'rooftops', types: ['Rooftop'], icon: 'business' },
  { key: 'gardens', types: ['Garden'], icon: 'flower-outline' },
  { key: 'heritage', types: ['Heritage', 'Street'], icon: 'library-outline' },
  { key: 'hotels', types: ['Hotel'], icon: 'key-outline' },
  { key: 'chalets', types: ['Chalet'], icon: 'bonfire-outline' },
  { key: 'cafes', types: ['Café'], icon: 'cafe-outline' },
  { key: 'beach', types: ['Beach'], icon: 'umbrella-outline' },
  { key: 'vineyards', types: ['Vineyard'], icon: 'wine-outline' },
  { key: 'nature', types: ['Nature'], icon: 'leaf-outline' },
  { key: 'unique', types: ['Yacht'], icon: 'sparkles-outline' },
];

export const isCategoryKey = (k: unknown): k is CategoryKey => CATEGORIES.some((c) => c.key === k);
export const categoryOf = (key: CategoryKey) => CATEGORIES.find((c) => c.key === key)!;

/** Places in a category (empty for studios). */
export function placesIn(key: CategoryKey, places: readonly Place[]): Place[] {
  const types = categoryOf(key).types;
  return types ? places.filter((p) => types.includes(p.type)) : [];
}
