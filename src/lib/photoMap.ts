/**
 * Lebanon photo map (PLAN.md Part H): photography studios, photographers and heritage sites
 * from Google Places. The Google key stays on the server (Edge Function `places-search`, which reads
 * GOOGLE_PLACES_KEY from its environment); the app keeps the answer for a day.
 */
import { HERITAGE_SITES, heritagePlaces, withHeritage, type Category, type MapPlace } from '../../supabase/functions/places-search/places';
import { cached } from './cache';
import { backendEnabled, sb } from './supabase';

export type { Category, MapPlace };
export { HERITAGE_SITES, heritagePlaces, withHeritage };
export type MapFilter = Category | 'all';
export const MAP_FILTERS: readonly MapFilter[] = ['studio', 'photographer', 'heritage', 'all'];

/** Center and zoom from the plan. */
export const LEBANON_CAMERA = { center: { latitude: 33.8547, longitude: 35.8623 }, zoom: 8, heading: 0, pitch: 0 };

/** Hides Google's own points of interest (shops, restaurants…), so only our three kinds show. */
export const HIDE_POI_STYLE = [{ featureType: 'poi', stylers: [{ visibility: 'off' }] }];

export class PhotoMapError extends Error {
  constructor(public code: 'NO_SERVER' | 'NO_KEY' | 'FAILED', message = code) {
    super(message);
  }
}

export async function fetchPhotoMap(): Promise<{ places: MapPlace[]; fetchedAt: number }> {
  if (!backendEnabled) throw new PhotoMapError('NO_SERVER');
  return cached('photo-map:v1', 24 * 60 * 60 * 1000, async () => {
    const { data, error } = await sb().functions.invoke('places-search', { body: {} });
    if (error) {
      const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new PhotoMapError(body?.error === 'NO_KEY' ? 'NO_KEY' : 'FAILED', body?.error ?? error.message);
    }
    return data as { places: MapPlace[]; fetchedAt: number };
  });
}

export const filterPlaces = (places: MapPlace[], f: MapFilter) => (f === 'all' ? places : places.filter((p) => p.category === f));

/** Google Maps directions to the place (opens the Maps app when installed). */
export const directionsUrl = (p: Pick<MapPlace, 'id' | 'lat' | 'lng' | 'fixed'>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}` +
  (p.fixed ? '' : `&destination_place_id=${encodeURIComponent(p.id)}`);
