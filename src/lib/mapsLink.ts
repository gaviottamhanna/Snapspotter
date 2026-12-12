import type { Coords } from '../types';

/** A Google Maps link people can paste (same rule as the database check on studios.maps_url). */
export const MAPS_LINK = /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps|(www\.)?google\.[a-z.]+\/maps|maps\.google\.[a-z.]+)(\/|\?)\S*$/i;

export const isMapsLink = (url: string) => url.trim().length <= 500 && MAPS_LINK.test(url.trim());

const inLebanonArea = (lat: number, lng: number) => lat > 32 && lat < 35.5 && lng > 34 && lng < 37.5;

/**
 * Reads the spot from a full Google Maps link ("@33.89,35.50", "!3d33.89!4d35.50", "q=33.89,35.50").
 * Short links (maps.app.goo.gl) carry no numbers: returns null, the link itself is still kept.
 */
export function coordsFromMapsLink(url: string): Coords | null {
  const u = decodeURIComponent(url);
  const m =
    u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ??
    u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ??
    u.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return inLebanonArea(lat, lng) ? { latitude: lat, longitude: lng } : null;
}

/** What "Open in Google Maps" opens: the page's own link, else its exact spot, else a search for its address. */
export function googleMapsUrl(p: { mapsUrl?: string; pinSet?: boolean; coords?: Coords; name: string; address?: string }) {
  if (p.mapsUrl) return p.mapsUrl;
  if (p.pinSet && p.coords) return `https://www.google.com/maps/search/?api=1&query=${p.coords.latitude},${p.coords.longitude}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.name, p.address, 'Lebanon'].filter(Boolean).join(', '))}`;
}
