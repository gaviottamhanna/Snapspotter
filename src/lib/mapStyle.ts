/**
 * The free map: OpenFreeMap tiles (OpenStreetMap data) drawn by MapLibre. No key, no card,
 * no usage limits. Directions still open Google Maps (see directionsUrl in photoMap.ts).
 * Google Maps inside the app can come back later, once Google billing works (PLAN.md, 9 Dec 2026).
 */
import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { language } from '../i18n';

export const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

type StyleLayer = { id: string; type: string; 'source-layer'?: string; layout?: Record<string, unknown> };
type Style = { layers: StyleLayer[]; [key: string]: unknown };

/** Place names in the app's language, falling back to the local name. */
export const nameField = (lang: string) =>
  lang === 'ar'
    ? ['coalesce', ['get', 'name:ar'], ['get', 'name']]
    : ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];

/**
 * Adjusts the downloaded style: labels in the app's language, and with hidePoi the map's own
 * shops, restaurants and other points of interest are removed (the photo map shows only ours).
 */
export function adjustStyle<T extends Style>(style: T, opts: { hidePoi: boolean; lang: string }): T {
  const layers = style.layers
    .filter((l) => !(opts.hidePoi && l['source-layer'] === 'poi'))
    .map((l) => {
      const text = l.layout?.['text-field'];
      if (l.type !== 'symbol' || !text || !JSON.stringify(text).includes('name')) return l;
      return { ...l, layout: { ...l.layout, 'text-field': nameField(opts.lang) } };
    });
  return { ...style, layers };
}

const cache = new Map<string, Style>();

/** The map style, ready to draw. Falls back to the plain style link if the download fails. */
export function useMapStyle(hidePoi: boolean): StyleSpecification | string | null {
  const key = `${hidePoi}:${language}`;
  const [style, setStyle] = useState<Style | string | null>(cache.get(key) ?? null);
  // The downloaded file is a full MapLibre style; only its layers are changed here.
  useEffect(() => {
    if (cache.has(key)) return;
    let live = true;
    fetch(MAP_STYLE_URL)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((s: Style) => {
        const adjusted = adjustStyle(s, { hidePoi, lang: language });
        cache.set(key, adjusted);
        if (live) setStyle(adjusted);
      })
      .catch(() => live && setStyle(MAP_STYLE_URL));
    return () => {
      live = false;
    };
  }, [key, hidePoi]);
  return style as StyleSpecification | string | null;
}

/** A circle of `meters` around a point, as a GeoJSON polygon (for "approximate area"). */
export function circlePolygon(lng: number, lat: number, meters: number, steps = 48): GeoJSON.Feature<GeoJSON.Polygon> {
  const dLat = meters / 111_320;
  const dLng = meters / (111_320 * Math.cos((lat * Math.PI) / 180));
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    ring.push([lng + dLng * Math.cos(a), lat + dLat * Math.sin(a)]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } };
}

/** Lebanon zoom levels: whole country, and one region. */
export const ZOOM = { lebanon: 7, region: 9.5, nearMe: 10 };
