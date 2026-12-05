/**
 * Sample data has no stock photos on phones: places get real, credited photos from
 * src/data/places_photos.json (scripts/import_place_photos.ts); everything else shows an
 * empty frame until the backend has real uploads.
 */
export const img = (_seed: string, _w = 900, _h = 1100) => '';
/** Sample people have no photo (never use real strangers' faces): the app shows their initials. */
export const avatar = (_seed: string) => '';
