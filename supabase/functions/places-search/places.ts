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
  /** One of our own heritage sites (always on the map, even without the Google key). */
  fixed?: boolean;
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
  'places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri,places.types,nextPageToken';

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
  types?: string[];
};

/**
 * Google kinds that are never a studio, a photographer or a heritage site. Text Search also returns
 * near matches (a camera shop, a hotel with "heritage" in its name, a restaurant in an old house),
 * so these are dropped and the map keeps only our three kinds.
 */
const OFF_TOPIC = new Set([
  'restaurant', 'cafe', 'bar', 'bakery', 'food', 'meal_takeaway', 'meal_delivery', 'night_club', 'lodging', 'hotel',
  'motel', 'guest_house', 'bed_and_breakfast', 'hostel', 'resort_hotel', 'store', 'shopping_mall', 'supermarket',
  'grocery_store', 'gas_station', 'bank', 'atm', 'car_repair', 'car_dealer', 'car_rental', 'pharmacy', 'hospital',
  'doctor', 'dentist', 'school', 'university', 'real_estate_agency', 'travel_agency', 'gym', 'beauty_salon',
  'hair_care', 'spa', 'wedding_venue', 'event_venue', 'banquet_hall', 'print_shop', 'electronics_store',
]);

export const isOffTopic = (types: string[] | undefined) =>
  (types ?? []).some((t) => OFF_TOPIC.has(t) || t.endsWith('_store') || t.endsWith('_restaurant') || t.endsWith('_shop'));

/** One page of a Text Search answer → map places (entries without a position are skipped). */
export function parseSearch(json: unknown, category: Category): { places: MapPlace[]; next?: string } {
  const body = (json ?? {}) as { places?: ApiPlace[]; nextPageToken?: string };
  const places = (body.places ?? [])
    .filter((p) => !isOffTopic(p.types))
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

/**
 * Lebanon's main heritage sites. They are always on the map, even before the Google Places key
 * is set up. `key` names the site in the app's translations (photo_map.site_<key>).
 */
export const HERITAGE_SITES: { key: string; name: string; lat: number; lng: number }[] = [
  { key: 'baalbek', name: 'Baalbek', lat: 34.0069, lng: 36.2039 },
  { key: 'byblos', name: 'Byblos', lat: 34.1208, lng: 35.6463 },
  { key: 'tyre', name: 'Tyre', lat: 33.2706, lng: 35.196 },
  { key: 'anjar', name: 'Anjar', lat: 33.7258, lng: 35.9297 },
  { key: 'beiteddine', name: 'Beiteddine', lat: 33.6953, lng: 35.5797 },
  { key: 'qadisha', name: 'Qadisha Valley', lat: 34.2464, lng: 35.935 },
  { key: 'saida_castle', name: 'Saida Sea Castle', lat: 33.5671, lng: 35.3707 },
  { key: 'jeita', name: 'Jeita Grotto', lat: 33.9436, lng: 35.6414 },
];

/** Our heritage sites as map places; `nameOf` gives the name in the app's language. */
export const heritagePlaces = (nameOf: (key: string, fallback: string) => string = (_k, f) => f): MapPlace[] =>
  HERITAGE_SITES.map((h) => ({
    id: `fixed:${h.key}`,
    name: nameOf(h.key, h.name),
    address: '',
    rating: null,
    ratingCount: 0,
    lat: h.lat,
    lng: h.lng,
    category: 'heritage',
    mapsUrl: `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`,
    fixed: true,
  }));

/** Distance in km between two points (good enough at Lebanon's size). */
const km = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot((a.lat - b.lat) * 111, (a.lng - b.lng) * 111 * Math.cos((a.lat * Math.PI) / 180));

/**
 * Our heritage sites first, then Google's places. A Google heritage result within 1.5 km of one of
 * our sites is the same site, so it is left out (no double pins). Studios and photographers stay.
 */
export function withHeritage(google: MapPlace[], fixed: MapPlace[] = heritagePlaces()): MapPlace[] {
  const rest = google.filter((p) => !(p.category === 'heritage' && fixed.some((f) => km(f, p) < 1.5)));
  return [...fixed, ...rest];
}
