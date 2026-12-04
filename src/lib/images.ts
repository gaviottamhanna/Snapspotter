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
