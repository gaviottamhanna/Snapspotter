// Google Places API (New) Text Search for the Lebanon photo map (PLAN.md Part H).
// Pure code (no Deno or app imports) so it is shared by the Edge Function and the tests.

export type Category = 'studio' | 'photographer' | 'heritage';

export type MapPlace = {
  id: string;
  name: string;
  address: string;
  rating: number | null;
  ratingCount: number;
  lat: number;
  lng: number;
  category: Category;
  /** Google Maps page of the place (Google asks apps to link to it). */
  mapsUrl: string | null;
};

/** The searches, in priority order: a place found by two searches keeps the first category. */
export const QUERIES: { category: Category; text: string }[] = [
  { category: 'studio', text: 'photography studio in Lebanon' },
  { category: 'photographer', text: 'photographer in Lebanon' },
  { category: 'heritage', text: 'heritage site in Lebanon' },
  { category: 'heritage', text: 'historical landmark in Lebanon' },
];

/** Lebanon's bounding box, so results stay inside the country. */
export const LEBANON_BOX = { low: { latitude: 33.05, longitude: 35.1 }, high: { latitude: 34.7, longitude: 36.65 } };

export const SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
/** Only the fields the map shows (Google bills by field). */
export const FIELD_MASK =
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri,nextPageToken';

export const searchBody = (text: string, pageToken?: string) => ({
  textQuery: text,
  languageCode: 'en',
  regionCode: 'LB',
  pageSize: 20,
  locationRestriction: { rectangle: LEBANON_BOX },
  ...(pageToken ? { pageToken } : {}),
});

type ApiPlace = {
  id?: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
};

/** One page of a Text Search answer → map places (entries without a position are skipped). */
export function parseSearch(json: unknown, category: Category): { places: MapPlace[]; next?: string } {
  const body = (json ?? {}) as { places?: ApiPlace[]; nextPageToken?: string };
  const places = (body.places ?? [])
    .filter((p) => p.id && typeof p.location?.latitude === 'number' && typeof p.location?.longitude === 'number')
    .map((p) => ({
      id: p.id!,
      name: p.displayName?.text?.trim() || '—',
      address: p.formattedAddress ?? '',
      rating: typeof p.rating === 'number' ? p.rating : null,
      ratingCount: p.userRatingCount ?? 0,
      lat: p.location!.latitude!,
      lng: p.location!.longitude!,
      category,
      mapsUrl: p.googleMapsUri ?? null,
    }));
  return { places, next: body.nextPageToken || undefined };
}

/** Lists in QUERIES order → one list without repeats (a place keeps its first category). */
export function mergePlaces(lists: MapPlace[][]): MapPlace[] {
  const seen = new Map<string, MapPlace>();
  for (const list of lists) for (const p of list) if (!seen.has(p.id)) seen.set(p.id, p);
  return [...seen.values()];
}
