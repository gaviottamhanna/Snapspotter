import type { Ionicons } from '@expo/vector-icons';
import type React from 'react';
import type { LocationEnvironment, LocationFeature, LocationStyle, LocationUse, Place, PlaceType } from '../types';

/**
 * "Explore by Category" (owner, 22 Dec 2026): a row between Featured and Hidden Gems; each opens its
 * own page, and the same categories are the map's filters. Studios are studio pages, not places.
 * No cafés or restaurants (owner, 22 Dec 2026: "I don't want Restaurants", "Shil caffe").
 */
export type CategoryKey =
  | 'apartments' | 'villas' | 'studios' | 'rooftops' | 'gardens' | 'heritage' | 'hotels'
  | 'chalets' | 'beach' | 'vineyards' | 'nature' | 'unique';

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

/** Location filters on a category page (owner, 22 Dec 2026). Empty fields don't filter. */
export type LocationFilter = {
  kind?: 'bookable' | 'free';
  price?: 'free' | 'hourly' | 'daily';
  use?: LocationUse;
  style?: LocationStyle;
  environment?: LocationEnvironment;
  features?: LocationFeature[];
};

export function filterLocations(places: readonly Place[], f: LocationFilter): Place[] {
  return places.filter((p) => {
    if (f.kind === 'bookable' && !p.isRental) return false;
    if (f.kind === 'free' && p.isRental) return false;
    if (f.price === 'free' && p.price.kind !== 'free') return false;
    if (f.price === 'hourly' && p.price.kind !== 'hourly') return false;
    if (f.price === 'daily' && p.price.kind !== 'daily' && !p.priceDay) return false;
    if (f.use && !p.suitableFor?.includes(f.use)) return false;
    if (f.style && !p.styles?.includes(f.style)) return false;
    // "Both" suits either choice.
    if (f.environment && p.environment !== f.environment && p.environment !== 'both') return false;
    const has = (x: LocationFeature) => p.features?.includes(x) || (x === 'parking' && p.parking);
    if (f.features?.some((x) => !has(x))) return false;
    return true;
  });
}

export const filterCount = (f: LocationFilter) =>
  [f.kind, f.price, f.use, f.style, f.environment].filter(Boolean).length + (f.features?.length ?? 0);
