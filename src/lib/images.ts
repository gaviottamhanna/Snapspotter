import type { PlaceImage } from '../types';

/**
 * Every photo uploaded to Supabase Storage has a 400px thumbnail next to it
 * ("<id>.jpg" and "<id>_thumb.jpg", see upload.ts and scripts/import_place_photos.ts).
 * Lists load the thumbnail, detail screens the full 1600px photo. Other addresses
 * (sample images, photos still on the phone) have no thumbnail and are used as they are.
 */
const STORAGE_JPG = /\/storage\/v1\/object\/public\/[^?#]+(?<!_thumb)\.jpg(?=$|[?#])/;

export function thumbOf(url: string | undefined | null): string | undefined {
  if (!url) return undefined;
  return STORAGE_JPG.test(url) ? url.replace(/\.jpg(?=$|[?#])/, '_thumb.jpg') : url;
}

/** Small version of a place photo, for lists, cards and map previews. */
export const placeThumb = (img: PlaceImage | undefined): string | undefined => (img ? img.thumbUrl ?? thumbOf(img.url) : undefined);
/** Full version of a place photo, for the place screen. */
export const placeFull = (img: PlaceImage | undefined): string | undefined => img?.url;
/** Wraps a plain photo address (one picked on the phone or uploaded by an owner). */
export const asPlaceImage = (url: string): PlaceImage => ({ url });
