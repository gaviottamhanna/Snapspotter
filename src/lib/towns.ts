import { TOWNS, type Town } from '../data/towns';
import { REGION_GROUPS, type District, type Region } from '../types';

/** A town or village the person picked in "Choose a region" (owner, 18 Dec 2026). */
export type PickedTown = { en: string; ar: string; lat: number; lng: number; district: District };

/** Villages of a district (empty for areas such as Jounieh that sit inside another district). */
export function townsOf(region: Region): PickedTown[] {
  const list = TOWNS[region as District] ?? [];
  return list.map((t) => toPicked(t, region as District));
}

const toPicked = ([en, ar, lat, lng]: Town, district: District): PickedTown => ({ en, ar, lat, lng, district });

/** Lower case, no Arabic marks or hamza forms, no dashes or "el/al" spacing differences. */
export function fold(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[-'’`.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

let ALL: (PickedTown & { key: string })[] | null = null;
function all() {
  if (!ALL) {
    ALL = [];
    for (const d of Object.keys(TOWNS) as District[]) {
      for (const t of TOWNS[d] ?? []) {
        const p = toPicked(t, d);
        ALL.push({ ...p, key: `${fold(p.en)} ${fold(p.ar)} ${fold(p.en).replace(/ /g, '')}` });
      }
    }
  }
  return ALL;
}

/** Towns whose English or Arabic name contains the words typed; names that start with them first. */
export function searchTowns(q: string, limit = 60): PickedTown[] {
  const f = fold(q);
  if (!f) return [];
  const words = f.split(' ');
  const hits = all().filter((t) => words.every((w) => t.key.includes(w)));
  const starts = (t: PickedTown) => fold(t.en).startsWith(f) || fold(t.ar).startsWith(f);
  return [...hits.filter(starts), ...hits.filter((t) => !starts(t))].slice(0, limit).map(({ key: _k, ...t }) => t);
}

/** Distance in km between two points. */
export function distanceKm(a: { latitude: number; longitude: number }, lat: number, lng: number): number {
  const r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(lat - a.latitude);
  const dLng = r(lng - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.latitude)) * Math.cos(r(lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** A place counts as "in" a village when it is this close to the village centre. */
export const NEAR_TOWN_KM = 6;
export const isNearTown = (coords: { latitude: number; longitude: number } | undefined, town: PickedTown) =>
  !!coords && distanceKm(coords, town.lat, town.lng) <= NEAR_TOWN_KM;

/** Governorates whose only district has the same name (Beirut, Akkar) or that are also a district (Nabatieh). */
export const isAlsoDistrict = (r: Region) => r in REGION_GROUPS && (REGION_GROUPS[r as keyof typeof REGION_GROUPS] as readonly string[]).includes(r);
