/**
 * Loads the Lebanese sample data from src/data/mock.ts into Supabase.
 * Safe to run again: rows are upserted by id and their sample photos replaced.
 *
 *   SUPABASE_URL=https://xxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... npm run seed
 *   ... npm run seed -- --places-only   # real places and their photos only, no sample pages
 *
 * The service-role key bypasses Row Level Security. Keep it on your computer or in CI
 * secrets; never put it in the app or in git.
 */
import { createClient } from '@supabase/supabase-js';
import { CREATORS, PHOTOGRAPHERS, PLACES, STUDIOS } from '../src/data/mock';

const url = process.env.SUPABASE_URL ?? process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });
// For the live app: the sample photographers, studios and creators are not real people.
const placesOnly = process.argv.includes('--places-only');

async function run<T>(what: string, p: PromiseLike<{ error: { message: string } | null; data?: T }>) {
  const { error } = await p;
  if (error) throw new Error(`${what}: ${error.message}`);
}

async function main() {
  // Places
  await run(
    'places',
    db.from('places').upsert(
      PLACES.map((p) => ({
        id: p.id,
        owner_id: null,
        name: p.name,
        region: p.region,
        type: p.type,
        description: p.description,
        access: p.access,
        price_kind: p.price.kind,
        price_amount: 'amount' in p.price ? p.price.amount : null,
        hours: p.hours ?? null,
        parking: p.parking ?? null,
        max_people: p.maxPeople ?? null,
        rules: p.rules ?? null,
        name_ar: p.nameAr ?? null,
        description_ar: p.descriptionAr ?? null,
        rules_ar: p.rulesAr ?? null,
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        exact_location_visible: p.exactLocationVisible,
        is_rental: p.isRental,
        hidden_gem: !!p.hiddenGem,
        is_new: !!p.isNew,
        status: p.status,
        approved_at: p.status === 'live' ? new Date().toISOString() : null,
        min_booking_hours: p.minBookingHours ?? null,
        allows_commercial: p.allowsCommercial ?? null,
        allows_video: p.allowsVideo ?? null,
        allows_crew: p.allowsCrew ?? null,
      })),
    ),
  );
  const placeIds = PLACES.map((p) => p.id);
  // Only replace sample photos; photos uploaded by owners and imported credits stay.
  await run('place photos (clear)', db.from('place_photos').delete().in('place_id', placeIds).is('uploaded_by', null).is('source_url', null));
  // Places whose imported photos are already in the table keep them.
  const { data: real } = await db.from('place_photos').select('place_id').in('place_id', placeIds).not('source_url', 'is', null);
  const hasReal = new Set((real ?? []).map((r) => r.place_id));
  await run(
    'place photos',
    db
      .from('place_photos')
      .insert(
        // Real photos from src/data/places_photos.json, with their credits (nothing for places without them).
        PLACES.filter((p) => !hasReal.has(p.id)).flatMap((p) =>
          p.images.map((img, position) => ({
            place_id: p.id,
            url: img.url,
            thumb_url: img.thumbUrl ?? null,
            position: 100 + position,
            author: img.author ?? null,
            license: img.license ?? null,
            license_url: img.licenseUrl ?? null,
            source_url: img.sourceUrl ?? null,
            source: img.source ?? null,
          })),
        ),
      ),
  );

  if (placesOnly) {
    console.log(`Seeded ${PLACES.length} places (pages skipped: --places-only).`);
    return;
  }

  // Pages (sample pages get a paid plan so all their sample photos can be published)
  await run(
    'photographers',
    db.from('photographers').upsert(
      PHOTOGRAPHERS.map((p) => ({
        id: p.id,
        name: p.name,
        avatar_url: p.avatar,
        bio: p.bio,
        regions: p.regions,
        specialties: p.specialties,
        starting_price: p.startingPrice,
        packages: p.packages,
        studio_id: p.studioId ?? null,
        lat: p.coords.latitude,
        lng: p.coords.longitude,
        status: 'published',
      })),
    ),
  );
  await run(
    'studios',
    db.from('studios').upsert(
      STUDIOS.map((s) => ({
        id: s.id,
        name: s.name,
        address: s.address,
        region: s.region,
        equipment: s.equipment,
        backdrops: s.backdrops,
        hours: s.hours,
        offers_rental: s.offersRental,
        offers_sessions: s.offersSessions,
        rental_price_per_hour: s.rentalPricePerHour,
        session_price: s.sessionPrice,
        photographer_id: s.photographerId ?? null,
        lat: s.coords.latitude,
        lng: s.coords.longitude,
        status: 'published',
      })),
    ),
  );
  await run(
    'subscriptions',
    db.from('subscriptions').upsert([
      ...PHOTOGRAPHERS.map((p) => ({ page_kind: 'photographer', page_id: p.id, plan: 'paid' })),
      ...STUDIOS.map((s) => ({ page_kind: 'studio', page_id: s.id, plan: 'paid' })),
    ]),
  );
  await run('portfolio (clear)', db.from('portfolio_photos').delete().is('owner_id', null));
  await run(
    'portfolio',
    db.from('portfolio_photos').insert([
      ...PHOTOGRAPHERS.flatMap((p) => p.portfolio.map((url, position) => ({ page_kind: 'photographer', page_id: p.id, url, published: true, position }))),
      ...STUDIOS.flatMap((s) => s.images.map((url, position) => ({ page_kind: 'studio', page_id: s.id, url, published: true, position }))),
    ]),
  );

  await run(
    'creators',
    db.from('creators').upsert(
      CREATORS.map((c) => ({
        id: c.id,
        name: c.name,
        avatar_url: c.avatar,
        region: c.region,
        content_types: c.contentTypes,
        instagram: c.instagram ?? null,
        tiktok: c.tiktok ?? null,
        bio: c.bio,
        samples: c.samples,
        open_to_collab: c.openToCollab,
      })),
    ),
  );

  console.log(`Seeded ${PLACES.length} places, ${PHOTOGRAPHERS.length} photographers, ${STUDIOS.length} studios, ${CREATORS.length} creators.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
