/**
 * Everything the app reads from and writes to Supabase, mapped to the app's own types.
 * Screens never call this directly: the store calls it (reads) and the sync queue
 * calls it (writes), so the app keeps working offline.
 */
import type {
  Rating,
  BookingRequest,
  Conversation,
  Creator,
  ListingStatus,
  MyCreatorProfile,
  MyPhotographerProfile,
  MyStudioProfile,
  Offer,
  Photographer,
  Place,
  PlaceImage,
  PortfolioPhoto,
  ProStatus,
  Region,
  Role,
  SavedItem,
  SavedKind,
  Studio,
  Subscription,
  User,
  Watermark,
} from '../types';
import { REGION_CENTERS } from '../data/mock';
import { sb } from './supabase';
import { isLocalUri, removeStoredPhoto, uploadIdDocument, uploadPhoto } from './upload';

export type ProKind = 'photographer' | 'studio';

/** Each user has at most one page of each kind; its id is derived from the user id. */
export const pageId = (kind: ProKind | 'creator', uid: string) =>
  `${kind === 'photographer' ? 'ph' : kind === 'studio' ? 'st' : 'cr'}-${uid}`;

const ms = (t?: string | null) => (t ? new Date(t).getTime() : undefined);
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const csv = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

function check<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) throw Object.assign(new Error(res.error.message), { code: res.error.code });
  return res.data;
}

/* ------------------------------- row types -------------------------------- */

type PlaceRow = {
  id: string; owner_id: string | null; name: string; region: string; type: string; description: string;
  access: Place['access']; price_kind: Place['price']['kind']; price_amount: number | null; hours: string | null;
  parking: boolean | null; max_people: number | null; rules: string | null; lat: number; lng: number;
  exact_location_visible: boolean; is_rental: boolean; hidden_gem: boolean; is_new: boolean; status: ListingStatus;
  min_booking_hours: number | null; allows_commercial: boolean | null; allows_video: boolean | null; allows_crew: boolean | null;
  best_time?: string | null; crowd?: Place['crowd'] | null; permit_note?: string | null;
  name_ar?: string | null; description_ar?: string | null; rules_ar?: string | null; best_time_ar?: string | null;
  permit_note_ar?: string | null; warning?: string | null; warning_ar?: string | null;
  entry_status?: Place['entryStatus'] | null; entry_fee?: string | null; entry_fee_ar?: string | null;
  price_day?: number | null; styles?: string[] | null; environment?: string | null; suitable_for?: string[] | null;
  features?: string[] | null; facilities?: string | null; facilities_ar?: string | null;
};
type PlacePhotoRow = {
  id: string;
  place_id: string;
  url: string;
  thumb_url: string | null;
  is_owner_upload: boolean;
  position: number;
  author?: string | null;
  license?: string | null;
  source_url?: string | null;
  license_url?: string | null;
  source?: 'wikimedia' | 'unsplash' | 'pexels' | 'community' | null;
};
type PortfolioRow = {
  id: string; page_kind: ProKind; page_id: string; url: string; thumb_url: string | null;
  storage_path: string | null; published: boolean; position: number; moderation?: 'pending' | 'ok' | 'flagged';
};
type SubRow = {
  page_kind: ProKind; page_id: string; plan: Subscription['plan']; trial_used: boolean;
  trial_start: string | null; trial_end: string | null; billing_issue: boolean;
  tier?: Subscription['tier']; selling_unlocked?: boolean; current_period_end?: string | null; store?: string | null;
};

/* ------------------------------ row → app type ----------------------------- */

const priceOf = (r: PlaceRow): Place['price'] =>
  r.price_kind === 'hourly' || r.price_kind === 'daily'
    ? { kind: r.price_kind, amount: Number(r.price_amount ?? 0) }
    : { kind: r.price_kind };

function placeFromRow(r: PlaceRow, photos: PlacePhotoRow[]): Place {
  const mine = photos
    .filter((p) => p.place_id === r.id)
    .sort((a, b) => Number(b.is_owner_upload) - Number(a.is_owner_upload) || a.position - b.position);
  return {
    id: r.id,
    slug: (r as { slug?: string }).slug ?? undefined,
    name: r.name,
    region: r.region as Region,
    type: r.type as Place['type'],
    images: mine.map((p) => ({
      url: p.url,
      thumbUrl: p.thumb_url ?? undefined,
      author: p.author ?? undefined,
      license: p.license ?? undefined,
      licenseUrl: p.license_url ?? undefined,
      sourceUrl: p.source_url ?? undefined,
      source: p.source ?? undefined,
    })),
    description: r.description,
    access: r.access,
    price: priceOf(r),
    hours: r.hours ?? undefined,
    parking: r.parking ?? undefined,
    maxPeople: r.max_people ?? undefined,
    priceDay: r.price_day ?? undefined,
    styles: (r.styles ?? []) as Place['styles'],
    environment: (r.environment ?? undefined) as Place['environment'],
    suitableFor: (r.suitable_for ?? []) as Place['suitableFor'],
    features: (r.features ?? []) as Place['features'],
    facilities: r.facilities ?? undefined,
    facilitiesAr: r.facilities_ar ?? undefined,
    rules: r.rules ?? undefined,
    coords: { latitude: r.lat, longitude: r.lng },
    exactLocationVisible: r.exact_location_visible,
    isRental: r.is_rental,
    ownerId: r.owner_id ?? undefined,
    hiddenGem: r.hidden_gem,
    isNew: r.is_new,
    status: r.status,
    minBookingHours: r.min_booking_hours ?? undefined,
    allowsCommercial: r.allows_commercial ?? undefined,
    allowsVideo: r.allows_video ?? undefined,
    allowsCrew: r.allows_crew ?? undefined,
    bestTime: r.best_time ?? undefined,
    crowd: r.crowd ?? undefined,
    permitNote: r.permit_note ?? undefined,
    warning: r.warning ?? undefined,
    nameAr: r.name_ar ?? undefined,
    descriptionAr: r.description_ar ?? undefined,
    rulesAr: r.rules_ar ?? undefined,
    bestTimeAr: r.best_time_ar ?? undefined,
    permitNoteAr: r.permit_note_ar ?? undefined,
    warningAr: r.warning_ar ?? undefined,
    entryStatus: r.entry_status ?? undefined,
    entryFee: r.entry_fee ?? undefined,
    entryFeeAr: r.entry_fee_ar ?? undefined,
  };
}

/* -------------------------------- contacts -------------------------------- */
// WhatsApp and Instagram live in their own table (migration 20261205000700). Visitors only
// learn whether a page has them; the numbers come from reveal_contact() when tapped.

export type ContactKind = 'photographer' | 'studio' | 'creator' | 'place';
type Flags = Map<string, { has_whatsapp: boolean; has_instagram: boolean }>;
const flagKey = (kind: ContactKind, id: string) => `${kind}:${id}`;
const flagsOf = (flags: Flags, kind: ContactKind, id: string) => {
  const f = flags.get(flagKey(kind, id));
  return { hasWhatsapp: !!f?.has_whatsapp, hasInstagram: !!f?.has_instagram };
};

/** Saves the owner's own WhatsApp number and Instagram name for one page. */
export async function saveContact(kind: ContactKind, id: string, whatsapp?: string | null, instagram?: string | null) {
  check(
    await sb()
      .from('contacts')
      .upsert({ page_kind: kind, page_id: id, whatsapp: whatsapp || null, instagram: instagram || null }, { onConflict: 'page_kind,page_id' }),
  );
}

export type RevealError = 'SIGN_IN_REQUIRED' | 'BLOCKED' | 'CONTACT_LIMIT' | 'OFFLINE' | 'OTHER';

/** The WhatsApp number / Instagram name of a page, for signed-in users (logged and rate-limited by the server). */
export async function revealContact(
  kind: ContactKind,
  id: string,
  channel: 'whatsapp' | 'instagram',
): Promise<{ ok: true; whatsapp?: string; instagram?: string } | { ok: false; error: RevealError }> {
  const { data, error } = await sb().rpc('reveal_contact', { p_kind: kind, p_id: id, p_channel: channel });
  if (error) {
    const known = (['SIGN_IN_REQUIRED', 'BLOCKED', 'CONTACT_LIMIT'] as const).find((k) => error.message.includes(k));
    return { ok: false, error: known ?? (/fetch|network/i.test(error.message) ? 'OFFLINE' : 'OTHER') };
  }
  const row = (data as { whatsapp: string | null; instagram: string | null }[] | null)?.[0];
  return { ok: true, whatsapp: row?.whatsapp ?? undefined, instagram: row?.instagram ?? undefined };
}

const photosFor = (rows: PortfolioRow[], kind: ProKind, id: string, cover?: string | null) => {
  const list = rows.filter((p) => p.page_kind === kind && p.page_id === id).sort((a, b) => a.position - b.position);
  const c = list.find((p) => p.id === cover);
  return (c ? [c, ...list.filter((p) => p !== c)] : list).map((p) => p.url);
};

/* -------------------------------- catalog --------------------------------- */

export type Catalog = { places: Place[]; photographers: Photographer[]; studios: Studio[]; creators: Creator[]; fetchedAt: number };

/** Public app settings (admins change them in the app_settings table). */
export async function fetchSettings(): Promise<{ usdLbpRate: number | null; minVersion: unknown; storeUrls: unknown; support: unknown }> {
  const { data, error } = await sb().from('app_settings').select('key,value');
  if (error) throw error;
  const get = (k: string) => data?.find((r) => r.key === k)?.value;
  const rate = Number(get('usd_lbp_rate'));
  return { usdLbpRate: rate > 0 ? rate : null, minVersion: get('min_version'), storeUrls: get('store_urls'), support: get('support') };
}

/** Public listings: live places, published pages and creators open to collaborations. */

export async function fetchCatalog(myUid?: string): Promise<Catalog> {
  const c = sb();
  const [places, placePhotos, phs, sts, crs, portfolio, contactFlags, blocks, verifiedRows, ratings, proRows, featuredRows, claimableRows] = await Promise.all([
    c.from('places_public').select('*').eq('status', 'live').then(check),
    // Admins can read hidden photos too (RLS); the public catalog never shows them (owner, 18 Dec 2026).
    c.from('place_photos').select('id,place_id,url,thumb_url,is_owner_upload,position,author,license,license_url,source_url,source').eq('hidden', false).then(check),
    c.from('photographers').select('*').eq('status', 'published').then(check),
    c.from('studios').select('*').eq('status', 'published').then(check),
    c.from('creators').select('*').eq('open_to_collab', true).then(check),
    c.from('portfolio_photos').select('id,page_kind,page_id,url,thumb_url,storage_path,published,position').eq('published', true).then(check),
    c.from('contact_flags').select('page_kind,page_id,has_whatsapp,has_instagram').then(check),
    // People I blocked: their pages and places are hidden from me.
    myUid ? c.from('blocks').select('blocked').then(check) : Promise.resolve([]),
    // Verified badge: accounts whose ID was checked (ids only).
    c.from('verified_users').select('user_id').then(check),
    fetchRatings().catch(() => new Map<string, Rating>()),
    // Pro pages (trial or paid) and places featured now. Optional: an older database has neither.
    c.from('pro_pages').select('*').then((r) => (r.error ? [] : r.data)),
    c.from('featured_places').select('place_id,featured_until').then((r) => (r.error ? [] : r.data)),
    // Unclaimed pages made by admins (claim button). Optional too.
    c.from('claimable_pages').select('page_kind,page_id').then((r) => (r.error ? [] : r.data)),
  ]);
  const proRowsTyped = (proRows ?? []) as { page_kind: string; page_id: string; featured: boolean; top?: boolean; premium?: boolean }[];
  const proMap = new Map(proRowsTyped.map((r) => [`${r.page_kind}:${r.page_id}`, r.featured]));
  const topSet = new Set(proRowsTyped.filter((r) => r.top).map((r) => `${r.page_kind}:${r.page_id}`));
  const premiumSet = new Set(proRowsTyped.filter((r) => r.premium).map((r) => `${r.page_kind}:${r.page_id}`));
  const claimable = new Set(((claimableRows ?? []) as { page_kind: string; page_id: string }[]).map((r) => `${r.page_kind}:${r.page_id}`));
  const unclaimed = (kind: string, id: string) => (claimable.has(`${kind}:${id}`) ? { unclaimed: true } : {});
  const proOf = (kind: string, id: string) =>
    proMap.has(`${kind}:${id}`) ? { pro: true, featured: proMap.get(`${kind}:${id}`), ...(topSet.has(`${kind}:${id}`) ? { top: true } : {}), ...(premiumSet.has(`${kind}:${id}`) ? { premium: true } : {}) } : {};
  const featuredUntil = new Map(((featuredRows ?? []) as { place_id: string; featured_until: string }[]).map((r) => [r.place_id, new Date(r.featured_until).getTime()]));
  const verifiedSet = new Set(((verifiedRows ?? []) as { user_id: string }[]).map((v) => v.user_id));
  const verified = (r: { owner_id: string | null }) => !!r.owner_id && verifiedSet.has(r.owner_id);
  const ratingOf = (kind: string, id: string) => ratings.get(`${kind}:${id}`);
  const pf = portfolio as PortfolioRow[];
  const flags: Flags = new Map((contactFlags as any[]).map((f) => [flagKey(f.page_kind, f.page_id), f]));
  // My own pages are shown from local state (they update instantly), so skip them here.
  const blocked = new Set(((blocks ?? []) as { blocked: string }[]).map((b) => b.blocked));
  const notMine = (r: { owner_id: string | null }) => (!myUid || r.owner_id !== myUid) && !(r.owner_id && blocked.has(r.owner_id));
  return {
    fetchedAt: Date.now(),
    places: (places as PlaceRow[]).filter(notMine).map((r) => ({ ...placeFromRow(r, placePhotos as PlacePhotoRow[]), ...flagsOf(flags, 'place', r.id), rating: ratingOf('place', r.id), featuredUntil: featuredUntil.get(r.id), ...unclaimed('place', r.id) })),
    photographers: (phs as any[]).filter(notMine).map(
      (r): Photographer => ({
        id: r.id,
        name: r.name,
        avatar: r.avatar_url ?? '',
        bio: r.bio,
        regions: r.regions,
        specialties: r.specialties,
        portfolio: photosFor(pf, 'photographer', r.id, r.cover_photo_id),
        startingPrice: num(r.starting_price),
        packages: r.packages ?? [],
        studioId: r.studio_id ?? undefined,
        category: r.category === 'filmmaking' ? 'filmmaking' : 'photography',
        videoLinks: r.video_links ?? [],
        verified: verified(r),
        rating: ratingOf('photographer', r.id),
        watermark: r.watermark ?? 'off',
        slug: r.slug ?? undefined,
        ...unclaimed('photographer', r.id),
        ...proOf('photographer', r.id),
        ...flagsOf(flags, 'photographer', r.id),
        coords: r.lat != null ? { latitude: r.lat, longitude: r.lng } : REGION_CENTERS[(r.regions[0] as Region) ?? 'Beirut'],
        mapsUrl: r.maps_url ?? undefined,
        pinSet: !!r.pin_set,
      }),
    ),
    studios: (sts as any[]).filter(notMine).map(
      (r): Studio => ({
        id: r.id,
        name: r.name,
        address: r.address,
        region: (r.region ?? 'Beirut') as Region,
        images: photosFor(pf, 'studio', r.id, r.cover_photo_id),
        equipment: r.equipment,
        backdrops: r.backdrops,
        hours: r.hours,
        offersRental: r.offers_rental,
        offersSessions: r.offers_sessions,
        rentalPricePerHour: num(r.rental_price_per_hour),
        sessionPrice: num(r.session_price),
        specialties: (r.specialties ?? []) as Studio['specialties'],
        photographerId: r.photographer_id ?? undefined,
        ...flagsOf(flags, 'studio', r.id),
        verified: verified(r),
        rating: ratingOf('studio', r.id),
        watermark: r.watermark ?? 'off',
        slug: r.slug ?? undefined,
        ...unclaimed('studio', r.id),
        ...proOf('studio', r.id),
        coords: r.lat != null ? { latitude: r.lat, longitude: r.lng } : REGION_CENTERS[(r.region as Region) ?? 'Beirut'],
        mapsUrl: r.maps_url ?? undefined,
        pinSet: !!r.pin_set,
      }),
    ),
    creators: (crs as any[]).filter(notMine).map(
      (r): Creator => ({
        id: r.id,
        name: r.name,
        avatar: r.avatar_url ?? '',
        region: (r.region ?? 'Beirut') as Region,
        contentTypes: r.content_types,
        ...flagsOf(flags, 'creator', r.id),
        verified: verified(r),
        rating: ratingOf('creator', r.id),
        tiktok: r.tiktok ?? undefined,
        instagramFollowers: r.instagram_followers ?? undefined,
        tiktokFollowers: r.tiktok_followers ?? undefined,
        samples: r.samples,
        bio: r.bio,
        openToCollab: r.open_to_collab,
        tick: !!r.tick_until && new Date(r.tick_until).getTime() > Date.now(),
      }),
    ),
  };
}

/* ------------------------------ my own data ------------------------------- */

export type Mine = {
  user: User;
  isAdmin: boolean;
  photographer: MyPhotographerProfile | null;
  studio: MyStudioProfile | null;
  creator: MyCreatorProfile | null;
  myLocations: Place[];
  saved: SavedItem[];
  requests: BookingRequest[];
  conversations: Conversation[];
  billingIssue: Partial<Record<ProKind, boolean>>;
};

const subOf = (s?: SubRow): Subscription => ({
  plan: s?.plan ?? 'basic',
  trialUsed: s?.trial_used ?? false,
  trialStart: ms(s?.trial_start),
  trialEnd: ms(s?.trial_end),
  tier: s?.tier ?? null,
  sellingUnlocked: s?.selling_unlocked ?? false,
  periodEnd: ms(s?.current_period_end ?? null),
  store: s?.store ?? null,
});

const portfolioOf = (rows: PortfolioRow[], kind: ProKind, id: string): PortfolioPhoto[] =>
  rows
    .filter((p) => p.page_kind === kind && p.page_id === id)
    .sort((a, b) => a.position - b.position)
    .map((p) => ({ id: p.id, uri: p.url, published: p.published, storagePath: p.storage_path ?? undefined, moderation: p.moderation ?? 'ok' }));

export async function fetchMine(uid: string): Promise<Mine> {
  const c = sb();
  const [profile, admin, ph, st, cr, subs, portfolio, places, placePhotos, saved, bookings, collabs, convs, msgs, myContacts] =
    await Promise.all([
      c.from('profiles').select('*').eq('id', uid).single().then(check),
      c.from('admins').select('user_id').eq('user_id', uid).then(check),
      c.from('photographers').select('*').eq('owner_id', uid).maybeSingle().then(check),
      c.from('studios').select('*').eq('owner_id', uid).maybeSingle().then(check),
      c.from('creators').select('*').eq('owner_id', uid).maybeSingle().then(check),
      c.from('subscriptions').select('*').eq('owner_id', uid).then(check),
      c.from('portfolio_photos').select('*').eq('owner_id', uid).then(check),
      c.from('places').select('*').eq('owner_id', uid).then(check),
      c.from('place_photos').select('id,place_id,url,thumb_url,is_owner_upload,position').eq('uploaded_by', uid).then(check),
      c.from('saved_items').select('kind,item_id').then(check),
      c.from('booking_requests').select('*').order('created_at', { ascending: false }).then(check),
      c.from('collaboration_requests').select('*').order('created_at', { ascending: false }).then(check),
      c.from('conversations').select('*').order('created_at', { ascending: false }).then(check),
      c.from('messages').select('*').order('created_at', { ascending: true }).limit(2000).then(check),
      c.from('contacts').select('page_kind,page_id,whatsapp,instagram').eq('owner_id', uid).then(check),
    ]);
  const contactOf = (kind: ContactKind, id?: string) => {
    const r = (myContacts as any[]).find((x) => x.page_kind === kind && x.page_id === id);
    return { whatsapp: (r?.whatsapp as string | null) ?? undefined, instagram: (r?.instagram as string | null) ?? undefined };
  };
  const p = profile as any;
  const pf = portfolio as PortfolioRow[];
  const sub = (kind: ProKind, id: string) => (subs as SubRow[]).find((s) => s.page_kind === kind && s.page_id === id);
  const phr = ph as any;
  const str = st as any;
  const crr = cr as any;

  const photographer: MyPhotographerProfile | null = phr && {
    status: phr.status as ProStatus,
    photos: portfolioOf(pf, 'photographer', phr.id),
    coverId: phr.cover_photo_id ?? undefined,
    subscription: subOf(sub('photographer', phr.id)),
    views: phr.views,
    inquiriesDuringTrial: 0,
    displayName: phr.name,
    category: phr.category === 'filmmaking' ? 'filmmaking' : 'photography',
    videoLinks: phr.video_links ?? [],
    avatar: phr.avatar_url ?? undefined,
    bio: phr.bio,
    regions: phr.regions,
    specialties: phr.specialties,
    startingPrice: phr.starting_price != null ? String(phr.starting_price) : '',
    packages: phr.packages ?? [],
    featured: phr.featured ?? true,
    watermark: phr.watermark ?? 'off',
    slug: phr.slug ?? undefined,
    mapsUrl: phr.maps_url ?? undefined,
    pin: phr.pin_set && phr.lat != null ? { latitude: phr.lat, longitude: phr.lng } : null,
    ...contactOf('photographer', phr.id),
  };
  const studio: MyStudioProfile | null = str && {
    status: str.status as ProStatus,
    photos: portfolioOf(pf, 'studio', str.id),
    coverId: str.cover_photo_id ?? undefined,
    subscription: subOf(sub('studio', str.id)),
    views: str.views,
    inquiriesDuringTrial: 0,
    featured: str.featured ?? true,
    watermark: str.watermark ?? 'off',
    slug: str.slug ?? undefined,
    name: str.name,
    address: str.address,
    region: str.region,
    equipment: str.equipment.join(', '),
    backdrops: str.backdrops.join(', '),
    hours: str.hours,
    offersRental: str.offers_rental,
    offersSessions: str.offers_sessions,
    rentalPricePerHour: str.rental_price_per_hour != null ? String(str.rental_price_per_hour) : '',
    sessionPrice: str.session_price != null ? String(str.session_price) : '',
    specialties: (str.specialties ?? []) as MyStudioProfile['specialties'],
    linkPhotographer: !!str.photographer_id,
    mapsUrl: str.maps_url ?? undefined,
    pin: str.pin_set && str.lat != null ? { latitude: str.lat, longitude: str.lng } : null,
    ...contactOf('studio', str.id),
  };
  const creator: MyCreatorProfile | null = crr && {
    avatar: crr.avatar_url ?? undefined,
    region: crr.region,
    contentTypes: crr.content_types,
    instagram: contactOf('creator', crr.id).instagram ?? '',
    whatsapp: contactOf('creator', crr.id).whatsapp,
    tiktok: crr.tiktok ?? '',
    instagramFollowers: crr.instagram_followers ?? undefined,
    tiktokFollowers: crr.tiktok_followers ?? undefined,
    bio: crr.bio,
    samples: crr.samples,
    openToCollab: crr.open_to_collab,
    tickUntil: crr.tick_until ? new Date(crr.tick_until).getTime() : undefined,
    tickSource: crr.tick_source ?? undefined,
  };

  // Inquiries received while the trial was running (shown on the dashboard).
  const trialInquiries = (kind: ProKind, page: MyPhotographerProfile | MyStudioProfile | null, id?: string) => {
    if (!page?.subscription.trialStart || !id) return 0;
    const kinds = kind === 'photographer' ? ['photographer'] : ['studio_rental', 'studio_session'];
    return (bookings as any[]).filter(
      (b) => b.owner_id === uid && b.target_id === id && kinds.includes(b.kind) && ms(b.created_at)! >= page.subscription.trialStart!,
    ).length;
  };
  if (photographer) photographer.inquiriesDuringTrial = trialInquiries('photographer', photographer, phr?.id);
  if (studio) studio.inquiriesDuringTrial = trialInquiries('studio', studio, str?.id);

  const requests: BookingRequest[] = [
    ...(bookings as any[]).map(
      (b): BookingRequest => ({
        id: b.id,
        kind: b.kind,
        targetId: b.target_id,
        targetName: b.target_name,
        targetImage: b.target_image,
        direction: b.requester_id === uid ? 'sent' : 'received',
        fromName: b.requester_name,
        serviceType: b.service_type,
        date: b.date,
        time: b.time,
        durationHours: Number(b.duration_hours),
        people: b.people,
        shootLocation: b.shoot_location ?? undefined,
        budget: b.budget ?? undefined,
        notes: b.notes ?? undefined,
        status: b.status,
        offer: b.offer ?? undefined,
        createdAt: ms(b.created_at)!,
        conversationId: b.conversation_id ?? undefined,
      }),
    ),
    ...(collabs as any[]).map(
      (b): BookingRequest => ({
        id: b.id,
        kind: 'collaboration',
        targetId: b.creator_id,
        targetName: b.target_name,
        targetImage: b.target_image,
        direction: b.requester_id === uid ? 'sent' : 'received',
        fromName: b.requester_name,
        serviceType: b.title,
        date: b.date ?? '',
        time: '',
        durationHours: 0,
        people: 0,
        budget: b.budget ?? undefined,
        notes: b.notes ?? undefined,
        compensation: b.compensation ?? undefined,
        status: b.status,
        createdAt: ms(b.created_at)!,
        conversationId: b.conversation_id ?? undefined,
      }),
    ),
  ].sort((a, b) => b.createdAt - a.createdAt);

  const conversations: Conversation[] = (convs as any[]).map((cv) => {
    const iStarted = cv.created_by === uid;
    return {
      id: cv.id,
      withName: iStarted ? cv.target_name : cv.creator_name,
      withAvatar: iStarted ? cv.target_avatar : cv.creator_avatar,
      context: cv.context,
      isCollaboration: cv.is_collaboration,
      messages: (msgs as any[])
        .filter((m) => m.conversation_id === cv.id)
        .map((m) => ({ id: m.id, fromMe: m.sender_id === uid, text: m.text, at: ms(m.created_at)! })),
    };
  });

  return {
    user: {
      fullName: p.full_name,
      email: p.email,
      countryCode: p.country_code,
      phone: p.phone,
      verified: true,
      roles: p.roles as Role[],
      language: p.language,
    },
    isAdmin: (admin as unknown[]).length > 0,
    photographer,
    studio,
    creator,
    myLocations: (places as PlaceRow[]).map((r) => ({
      ...placeFromRow(r, (placePhotos as PlacePhotoRow[]).map((x) => ({ ...x, is_owner_upload: true }))),
      ...contactOf('place', r.id),
      listingPaid: !!(r as PlaceRow & { listing_paid?: boolean }).listing_paid,
    })),
    saved: (saved as any[]).map((s) => ({ kind: s.kind as SavedKind, id: s.item_id })),
    requests,
    conversations,
    billingIssue: {
      photographer: phr ? !!sub('photographer', phr.id)?.billing_issue : false,
      studio: str ? !!sub('studio', str.id)?.billing_issue : false,
    },
  };
}

/* --------------------------------- writes ---------------------------------- */
// Every write is idempotent (upsert by id) so the sync queue can safely retry it.

export async function updateProfile(uid: string, u: Partial<User>) {
  const row: Record<string, unknown> = {};
  if (u.fullName !== undefined) row.full_name = u.fullName;
  if (u.countryCode !== undefined) row.country_code = u.countryCode;
  if (u.phone !== undefined) row.phone = u.phone;
  if (u.roles !== undefined) row.roles = u.roles;
  if (u.language !== undefined) row.language = u.language;
  if (Object.keys(row).length) check(await sb().from('profiles').update(row).eq('id', uid));
}

/** Upload a local image (avatar, creator sample) and return its public URL; remote URLs pass through. */
async function ensureRemote(uid: string, uri: string): Promise<string> {
  if (!isLocalUri(uri)) return uri;
  const id = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return (await uploadPhoto('portfolio', uid, id, uri)).url;
}

// Page status is never sent with the page itself: an admin may have published the page
// since this device last synced. Status changes go through setPageStatus.
export async function upsertPhotographer(uid: string, p: MyPhotographerProfile, linkedStudio: boolean) {
  const r = p.regions[0] ?? 'Beirut';
  check(
    await sb()
      .from('photographers')
      .upsert({
        id: pageId('photographer', uid),
        owner_id: uid,
        name: p.displayName,
        avatar_url: p.avatar ? await ensureRemote(uid, p.avatar) : null,
        bio: p.bio,
        regions: p.regions,
        specialties: p.specialties,
        category: p.category ?? 'photography',
        video_links: (p.videoLinks ?? []).map((v) => v.trim()).filter((v) => /^https:\/\//.test(v)).slice(0, 6),
        starting_price: num(p.startingPrice),
        packages: p.packages,
        studio_id: linkedStudio ? pageId('studio', uid) : null,
        lat: p.pin?.latitude ?? REGION_CENTERS[r].latitude,
        lng: p.pin?.longitude ?? REGION_CENTERS[r].longitude,
        pin_set: !!p.pin,
        maps_url: p.mapsUrl?.trim() || null,
        cover_photo_id: p.coverId ?? null,
      }),
  );
  await saveContact('photographer', pageId('photographer', uid), p.whatsapp, p.instagram);
}

export async function upsertStudio(uid: string, s: MyStudioProfile) {
  const r = s.region ?? 'Beirut';
  check(
    await sb()
      .from('studios')
      .upsert({
        id: pageId('studio', uid),
        owner_id: uid,
        name: s.name,
        address: s.address,
        region: s.region,
        equipment: csv(s.equipment),
        backdrops: csv(s.backdrops),
        hours: s.hours,
        offers_rental: s.offersRental,
        offers_sessions: s.offersSessions,
        rental_price_per_hour: num(s.rentalPricePerHour),
        session_price: num(s.sessionPrice),
        specialties: s.specialties ?? [],
        photographer_id: s.linkPhotographer ? pageId('photographer', uid) : null,
        lat: s.pin?.latitude ?? REGION_CENTERS[r].latitude,
        lng: s.pin?.longitude ?? REGION_CENTERS[r].longitude,
        pin_set: !!s.pin,
        maps_url: s.mapsUrl?.trim() || null,
        cover_photo_id: s.coverId ?? null,
      }),
  );
  await saveContact('studio', pageId('studio', uid), s.whatsapp, s.instagram);
}

export async function upsertCreator(uid: string, name: string, c: MyCreatorProfile) {
  check(
    await sb()
      .from('creators')
      .upsert({
        id: pageId('creator', uid),
        owner_id: uid,
        name,
        avatar_url: c.avatar ? await ensureRemote(uid, c.avatar) : null,
        region: c.region,
        content_types: c.contentTypes,
        tiktok: c.tiktok || null,
        instagram_followers: c.instagramFollowers ?? null,
        tiktok_followers: c.tiktokFollowers ?? null,
        bio: c.bio,
        samples: await Promise.all(c.samples.map((x) => ensureRemote(uid, x))),
        open_to_collab: c.openToCollab,
      }),
  );
  await saveContact('creator', pageId('creator', uid), c.whatsapp, c.instagram ? c.instagram.replace(/^@/, '').toLowerCase() : null);
}

export async function setPageStatus(uid: string, kind: ProKind, status: ProStatus) {
  check(await sb().from(kind === 'photographer' ? 'photographers' : 'studios').update({ status }).eq('id', pageId(kind, uid)));
}

/** Upload a portfolio photo (if still local) and save its row. Returns the public URL. */
export async function savePortfolioPhoto(uid: string, kind: ProKind, photo: PortfolioPhoto, position: number) {
  let url = photo.uri;
  let thumb: string | null = null;
  let path: string | null = photo.storagePath ?? null;
  if (isLocalUri(photo.uri)) {
    const up = await uploadPhoto('portfolio', uid, photo.id, photo.uri);
    url = up.url;
    thumb = up.thumbUrl;
    path = up.path;
  }
  check(
    await sb().from('portfolio_photos').upsert({
      id: photo.id,
      page_kind: kind,
      page_id: pageId(kind, uid),
      owner_id: uid,
      url,
      thumb_url: thumb,
      storage_path: path,
      published: photo.published,
      position,
    }),
  );
  return { url, path };
}

export async function updatePortfolioPhoto(id: string, patch: { published?: boolean; position?: number }) {
  check(await sb().from('portfolio_photos').update(patch).eq('id', id));
}

export async function reorderPortfolio(ids: string[]) {
  await Promise.all(ids.map((id, position) => updatePortfolioPhoto(id, { position })));
}

export async function deletePortfolioPhoto(id: string, storagePath?: string) {
  check(await sb().from('portfolio_photos').delete().eq('id', id));
  if (storagePath) await removeStoredPhoto('portfolio', storagePath).catch(() => {});
}

export async function setCover(uid: string, kind: ProKind, photoId: string) {
  check(
    await sb()
      .from(kind === 'photographer' ? 'photographers' : 'studios')
      .update({ cover_photo_id: photoId })
      .eq('id', pageId(kind, uid)),
  );
}

export async function startTrial(uid: string, kind: ProKind) {
  check(await sb().rpc('start_trial', { kind, pid: pageId(kind, uid) }));
}

/** Save a location listing; local photos are uploaded first. Returns the stored image URLs. */
export async function upsertPlace(uid: string, place: Place): Promise<PlaceImage[]> {
  const c = sb();
  check(
    await c.from('places').upsert({
      id: place.id,
      owner_id: uid,
      name: place.name,
      region: place.region,
      type: place.type,
      description: place.description,
      access: place.access,
      price_kind: place.price.kind,
      price_amount: 'amount' in place.price ? place.price.amount : null,
      hours: place.hours ?? null,
      parking: place.parking ?? null,
      max_people: place.maxPeople ?? null,
      price_day: place.priceDay ?? null,
      styles: place.styles ?? [],
      environment: place.environment ?? null,
      suitable_for: place.suitableFor ?? [],
      features: place.features ?? [],
      facilities: place.facilities || null,
      facilities_ar: place.facilitiesAr || null,
      rules: place.rules ?? null,
      lat: place.coords.latitude,
      lng: place.coords.longitude,
      exact_location_visible: place.exactLocationVisible,
      is_rental: place.isRental,
      is_new: place.isNew ?? false,
      status: place.status,
      min_booking_hours: place.minBookingHours ?? null,
      allows_commercial: place.allowsCommercial ?? null,
      allows_video: place.allowsVideo ?? null,
      allows_crew: place.allowsCrew ?? null,
      best_time: place.bestTime ?? null,
      crowd: place.crowd ?? null,
      permit_note: place.permitNote ?? null,
      name_ar: place.nameAr || null,
      description_ar: place.descriptionAr || null,
      rules_ar: place.rulesAr || null,
      best_time_ar: place.bestTimeAr || null,
      permit_note_ar: place.permitNoteAr || null,
      warning: place.warning || null,
      warning_ar: place.warningAr || null,
    }),
  );
  await saveContact('place', place.id, place.whatsapp, place.instagram);
  // Replace the owner's photos with the current list, uploading new ones.
  const existing = (check(await c.from('place_photos').select('id,url,storage_path').eq('place_id', place.id).eq('is_owner_upload', true)) ?? []) as {
    id: string; url: string; storage_path: string | null;
  }[];
  const saved: PlaceImage[] = [];
  for (const [position, image] of place.images.entries()) {
    const uri = image.url;
    const found = existing.find((e) => e.url === uri);
    if (found) {
      check(await c.from('place_photos').update({ position }).eq('id', found.id));
      saved.push(image);
      continue;
    }
    let row = { url: uri, thumb_url: null as string | null, storage_path: null as string | null };
    if (isLocalUri(uri)) {
      const photoId = `${place.id}-${position}-${Date.now().toString(36)}`;
      const up = await uploadPhoto('places', uid, photoId, uri);
      row = { url: up.url, thumb_url: up.thumbUrl, storage_path: up.path };
    }
    check(await c.from('place_photos').insert({ place_id: place.id, ...row, uploaded_by: uid, is_owner_upload: true, position }));
    saved.push({ url: row.url, thumbUrl: row.thumb_url ?? undefined });
  }
  const removed = existing.filter((e) => !saved.some((x) => x.url === e.url));
  if (removed.length) {
    check(await c.from('place_photos').delete().in('id', removed.map((r) => r.id)));
    for (const r of removed) if (r.storage_path) await removeStoredPhoto('places', r.storage_path).catch(() => {});
  }
  return saved;
}

export async function setPlaceStatus(id: string, status: ListingStatus) {
  check(await sb().from('places').update({ status }).eq('id', id));
}

export async function setSaved(uid: string, kind: SavedKind, id: string, saved: boolean) {
  const t = sb().from('saved_items');
  if (saved) check(await t.upsert({ user_id: uid, kind, item_id: id }));
  else check(await t.delete().eq('user_id', uid).eq('kind', kind).eq('item_id', id));
}

export type NewConversation = {
  id: string; targetKind?: string; targetId?: string; context: string; isCollaboration?: boolean;
  creatorName: string; creatorAvatar: string; targetName: string; targetAvatar: string;
};

export async function createConversation(c: NewConversation) {
  const res = await sb().from('conversations').insert({
    id: c.id,
    target_kind: c.targetKind ?? null,
    target_id: c.targetId ?? null,
    context: c.context,
    is_collaboration: !!c.isCollaboration,
    creator_name: c.creatorName,
    creator_avatar: c.creatorAvatar,
    target_name: c.targetName,
    target_avatar: c.targetAvatar,
  });
  if (res.error && res.error.code !== '23505') check(res); // 23505: already created on an earlier try
}

export async function sendMessage(id: string, conversationId: string, text: string) {
  const res = await sb().from('messages').insert({ id, conversation_id: conversationId, text });
  if (res.error && res.error.code !== '23505') check(res);
}

export async function createRequest(r: BookingRequest) {
  const c = sb();
  const res =
    r.kind === 'collaboration'
      ? await c.from('collaboration_requests').insert({
          id: r.id,
          creator_id: r.targetId,
          target_name: r.targetName,
          target_image: r.targetImage,
          title: r.serviceType,
          compensation: r.compensation ?? null,
          budget: r.budget ?? null,
          date: r.date || null,
          notes: r.notes ?? null,
          conversation_id: r.conversationId ?? null,
        })
      : await c.from('booking_requests').insert({
          id: r.id,
          kind: r.kind,
          target_id: r.targetId,
          target_name: r.targetName,
          target_image: r.targetImage,
          service_type: r.serviceType,
          date: r.date,
          time: r.time,
          duration_hours: r.durationHours,
          people: r.people,
          shoot_location: r.shootLocation ?? null,
          budget: r.budget ?? null,
          notes: r.notes ?? null,
          conversation_id: r.conversationId ?? null,
        });
  if (res.error && res.error.code !== '23505') check(res);
}

export async function updateRequest(kind: BookingRequest['kind'], id: string, patch: { status?: BookingRequest['status']; offer?: Offer }) {
  check(await sb().from(kind === 'collaboration' ? 'collaboration_requests' : 'booking_requests').update(patch).eq('id', id));
}

export async function recordView(kind: ProKind, id: string) {
  await sb().rpc('record_view', { kind, pid: id });
}

/* ---------------------------------- admin ---------------------------------- */

export type ReviewItem = { kind: 'photographer' | 'studio' | 'location'; id: string; name: string; image?: string; subtitle: string };

export async function fetchReviewQueue(): Promise<ReviewItem[]> {
  const c = sb();
  const [ph, st, pl] = await Promise.all([
    c.from('photographers').select('id,name,avatar_url,regions').eq('status', 'under_review').then(check),
    c.from('studios').select('id,name,region').eq('status', 'under_review').then(check),
    c.from('places').select('id,name,region,type').eq('status', 'under_review').then(check),
  ]);
  return [
    ...(ph as any[]).map((r) => ({ kind: 'photographer' as const, id: r.id, name: r.name, image: r.avatar_url, subtitle: r.regions.join(' · ') })),
    ...(st as any[]).map((r) => ({ kind: 'studio' as const, id: r.id, name: r.name, subtitle: r.region ?? '' })),
    ...(pl as any[]).map((r) => ({ kind: 'location' as const, id: r.id, name: r.name, subtitle: `${r.region} · ${r.type}` })),
  ];
}

export async function adminReview(kind: ReviewItem['kind'], id: string, approve: boolean) {
  check(await sb().rpc('admin_review', { what: kind, target: id, approve }));
}

export async function adminSetHiddenGem(placeId: string, value: boolean) {
  check(await sb().rpc('admin_set_hidden_gem', { place: placeId, value }));
}

/** Visitor info on a place, editable by its owner and by admins. */
export type PlaceInfo = Pick<Place, 'bestTime' | 'crowd' | 'permitNote' | 'warning' | 'bestTimeAr' | 'permitNoteAr' | 'warningAr'>;

/** Admins: set best time, crowd, permit and warning on any place (the RLS policy lets admins update places). */
export async function adminSetPlaceInfo(placeId: string, info: PlaceInfo) {
  const rows = check(
    await sb()
      .from('places')
      .update({
        best_time: info.bestTime ?? null,
        crowd: info.crowd ?? null,
        permit_note: info.permitNote ?? null,
        warning: info.warning ?? null,
        best_time_ar: info.bestTimeAr ?? null,
        permit_note_ar: info.permitNoteAr ?? null,
        warning_ar: info.warningAr ?? null,
      })
      .eq('id', placeId)
      .select('id'),
  );
  if (!rows?.length) throw new Error('Place not found or not allowed');
}

export type AdminStats = { users: number; places: number; photographers: number; studios: number; requests: number; trials: number; paid: number };

export async function adminStats(): Promise<AdminStats> {
  return check(await sb().rpc('admin_stats')) as AdminStats;
}

/* ------------------------- unclaimed pages and invites ------------------------- */

export type PageKind = 'photographer' | 'studio' | 'place';
export type ClaimStatus = 'unclaimed' | 'invited' | 'claim_requested' | 'claimed' | 'verified' | 'live';
export type AdminPage = {
  kind: PageKind; id: string; name: string; region: string | null; status: ClaimStatus; code: string | null;
  whatsapp: string | null; instagram: string | null; invitedAt?: number; openedAt?: number; openCount: number;
  claimRequestedAt?: number; claimedAt?: number;
};

export async function adminPages(): Promise<AdminPage[]> {
  const rows = check(await sb().rpc('admin_pages')) as any[];
  return (rows ?? []).map((r) => ({
    kind: r.page_kind, id: r.page_id, name: r.name, region: r.region, status: r.status, code: r.code,
    whatsapp: r.whatsapp, instagram: r.instagram, invitedAt: ms(r.invited_at), openedAt: ms(r.opened_at), openCount: r.open_count,
    claimRequestedAt: ms(r.claim_requested_at), claimedAt: ms(r.claimed_at),
  }));
}

export type NewPage = { kind: PageKind; name: string; region: string; instagram?: string; whatsapp?: string; type?: string; photos: string[] };

/** Creates an unclaimed page with its photos (uploaded to the admin's own storage folder). */
export async function adminCreatePage(adminUid: string, p: NewPage): Promise<{ id: string; code: string }> {
  const c = sb();
  const rows = check(
    await c.rpc('admin_create_page', {
      p_kind: p.kind, p_name: p.name, p_region: p.region, p_instagram: p.instagram || null, p_whatsapp: p.whatsapp || null,
      p_type: p.type ?? null, p_lat: REGION_CENTERS[p.region as Region]?.latitude ?? null, p_lng: REGION_CENTERS[p.region as Region]?.longitude ?? null,
    }),
  ) as { page_id: string; code: string }[];
  const { page_id: id, code } = rows[0];
  for (const [position, uri] of p.photos.entries()) {
    const up = await uploadPhoto(p.kind === 'place' ? 'places' : 'portfolio', adminUid, `${id}-${position}-${Date.now().toString(36)}`, uri);
    check(await c.rpc('admin_add_page_photo', { p_kind: p.kind, p_id: id, p_url: up.url, p_thumb: up.thumbUrl, p_path: up.path, p_position: position }));
  }
  return { id, code };
}

export async function adminMarkInvited(code: string) {
  check(await sb().rpc('admin_mark_invited', { p_code: code }));
}

export async function adminDecideClaim(code: string, approve: boolean) {
  check(await sb().rpc('admin_decide_claim', { p_code: code, p_approve: approve }));
}

export async function openInvite(code: string): Promise<{ kind: PageKind; id: string; name: string; claimed: boolean } | null> {
  const { data, error } = await sb().rpc('open_invite', { p_code: code });
  if (error) {
    if (error.message.includes('INVITE_NOT_FOUND')) return null;
    throw new Error(error.message);
  }
  const r = (data as any[])?.[0];
  return r ? { kind: r.page_kind, id: r.page_id, name: r.name, claimed: r.claimed } : null;
}

export async function requestClaim(code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await sb().rpc('request_claim', { p_code: code });
  if (!error) return { ok: true };
  const known = ['ALREADY_CLAIMED', 'CLAIM_PENDING', 'HAS_PAGE', 'SIGN_IN_REQUIRED', 'ACCOUNT_SUSPENDED', 'INVITE_NOT_FOUND', 'PHONE_NOT_VERIFIED'].find((k) => error.message.includes(k));
  return { ok: false, error: known ?? error.message };
}

/* ---------------------------- reports and blocks ---------------------------- */

export type ReportKind = 'photographer' | 'studio' | 'creator' | 'place' | 'review' | 'message' | 'conversation' | 'photo' | 'user' | 'story' | 'gear' | 'agency' | 'model';
export const REPORT_REASONS = ['fake_profile', 'scam', 'no_show', 'harassment', 'inappropriate_photos', 'wrong_location', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export type SafetyResult = { ok: true } | { ok: false; error: 'SIGN_IN_REQUIRED' | 'SELF' | 'RATE_LIMIT' | 'NO_OWNER' | 'OFFLINE' | 'OTHER' };

function safetyError(e: unknown): SafetyResult {
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  if (/RATE_LIMIT/.test(msg)) return { ok: false, error: 'RATE_LIMIT' };
  if (/yourself/.test(msg)) return { ok: false, error: 'SELF' };
  if (/NO_OWNER/.test(msg)) return { ok: false, error: 'NO_OWNER' };
  if (/Not signed in|JWT|row-level security/i.test(msg)) return { ok: false, error: 'SIGN_IN_REQUIRED' };
  if (/fetch|network|Failed to/i.test(msg)) return { ok: false, error: 'OFFLINE' };
  return { ok: false, error: 'OTHER' };
}

/** Report content. Reporting the same thing twice counts as done. Admins are notified at once. */
export async function report(kind: ReportKind, id: string, reason: ReportReason, note?: string): Promise<SafetyResult> {
  try {
    const { error } = await sb().from('reports').insert({ target_kind: kind, target_id: id, reason, note: note?.trim() || null });
    if (error && error.code !== '23505') throw error;
    return { ok: true };
  } catch (e) {
    return safetyError(e);
  }
}

/** Block the person behind a page, review, message or chat. */
export async function blockOwner(kind: ReportKind, id: string): Promise<SafetyResult> {
  try {
    check(await sb().rpc('block_content_owner', { p_kind: kind, p_id: id }));
    return { ok: true };
  } catch (e) {
    return safetyError(e);
  }
}

export type BlockedPerson = { userId: string; name: string; blockedAt: number };
export async function myBlocks(): Promise<BlockedPerson[]> {
  const rows = (check(await sb().rpc('my_blocks')) ?? []) as { user_id: string; name: string; blocked_at: string }[];
  return rows.map((r) => ({ userId: r.user_id, name: r.name, blockedAt: Date.parse(r.blocked_at) }));
}
export async function unblock(userId: string) {
  check(await sb().from('blocks').delete().eq('blocked', userId));
}

/** Deletes the account and its data on the server (edge function delete-account). */
export async function deleteAccount() {
  const { error } = await sb().functions.invoke('delete-account', { body: { confirm: 'DELETE' } });
  if (error) throw error;
}

/* ------------------------------ admin: reports ------------------------------ */

export type ModerationAction = 'dismiss' | 'hide' | 'warn' | 'suspend' | 'ban';
export type AdminReport = {
  reportId: string;
  kind: ReportKind;
  targetId: string;
  label: string | null;
  hidden: boolean;
  userId: string | null;
  userName: string | null;
  accountStatus: 'active' | 'warned' | 'suspended' | 'banned' | null;
  suspendedUntil: number | null;
  count: number;
  reasons: ReportReason[];
  notes: string[];
  firstAt: number;
  lastAt: number;
  userReportCount: number;
  status: 'open' | 'dismissed' | 'actioned';
  action: ModerationAction | null;
};
export type UserReport = {
  reportId: string;
  kind: ReportKind;
  targetId: string;
  label: string | null;
  reason: ReportReason;
  note: string | null;
  status: AdminReport['status'];
  action: ModerationAction | null;
  createdAt: number;
};


export async function adminReports(status: 'open' | 'dismissed' | 'actioned' | 'all' = 'open'): Promise<AdminReport[]> {
  const rows = (check(await sb().rpc('admin_reports', { p_status: status })) ?? []) as any[];
  return rows.map((r) => ({
    reportId: r.report_id,
    kind: r.target_kind,
    targetId: r.target_id,
    label: r.target_label,
    hidden: !!r.target_hidden,
    userId: r.target_user,
    userName: r.user_name,
    accountStatus: r.account_status,
    suspendedUntil: r.suspended_until ? Date.parse(r.suspended_until) : null,
    count: r.report_count,
    reasons: r.reasons ?? [],
    notes: r.notes ?? [],
    firstAt: Date.parse(r.first_at),
    lastAt: Date.parse(r.last_at),
    userReportCount: r.user_report_count ?? 0,
    status: r.status,
    action: r.action,
  }));
}

export async function adminUserReports(userId: string): Promise<UserReport[]> {
  const rows = (check(await sb().rpc('admin_user_reports', { p_user: userId })) ?? []) as any[];
  return rows.map((r) => ({
    reportId: r.report_id,
    kind: r.target_kind,
    targetId: r.target_id,
    label: r.target_label,
    reason: r.reason,
    note: r.note,
    status: r.status,
    action: r.action,
    createdAt: Date.parse(r.created_at),
  }));
}

export async function adminModerate(reportId: string, action: ModerationAction, days = 7) {
  check(await sb().rpc('admin_moderate', { p_report: reportId, p_action: action, p_days: days }));
}

/* ------------------------------ ID verification ------------------------------ */

export type VerificationStatus = 'not_submitted' | 'pending' | 'verified' | 'rejected';
export type MyVerification = { status: VerificationStatus; reason: string | null; submittedAt: number | null; decidedAt: number | null };

export async function myVerification(uid: string): Promise<MyVerification> {
  const row = check(await sb().from('verifications').select('status,reason,submitted_at,decided_at').eq('user_id', uid).maybeSingle()) as {
    status: VerificationStatus;
    reason: string | null;
    submitted_at: string | null;
    decided_at: string | null;
  } | null;
  if (!row) return { status: 'not_submitted', reason: null, submittedAt: null, decidedAt: null };
  return {
    status: row.status,
    reason: row.reason,
    submittedAt: row.submitted_at ? Date.parse(row.submitted_at) : null,
    decidedAt: row.decided_at ? Date.parse(row.decided_at) : null,
  };
}

/** Upload the three photos to the private bucket, then send them for checking. */
export async function submitVerification(uid: string, uris: { front: string; back: string; selfie: string }) {
  const [front, back, selfie] = await Promise.all([
    uploadIdDocument(uid, 'front', uris.front),
    uploadIdDocument(uid, 'back', uris.back),
    uploadIdDocument(uid, 'selfie', uris.selfie),
  ]);
  check(await sb().rpc('submit_verification', { p_front: front, p_back: back, p_selfie: selfie }));
}

export type AdminVerification = {
  userId: string;
  name: string;
  email: string;
  roles: string[];
  pages: string[];
  status: VerificationStatus;
  files: { front: string | null; back: string | null; selfie: string | null };
  reason: string | null;
  submittedAt: number | null;
};

export async function adminVerifications(status: VerificationStatus | 'all' = 'pending'): Promise<AdminVerification[]> {
  const rows = (check(await sb().rpc('admin_verifications', { p_status: status })) ?? []) as any[];
  return rows.map((r) => ({
    userId: r.user_id,
    name: r.full_name ?? '',
    email: r.email ?? '',
    roles: r.roles ?? [],
    pages: r.pages ?? [],
    status: r.status,
    files: { front: r.front_path, back: r.back_path, selfie: r.selfie_path },
    reason: r.reason,
    submittedAt: r.submitted_at ? Date.parse(r.submitted_at) : null,
  }));
}

/** Links to the private ID photos, valid for 10 minutes. */
export async function idDocumentLinks(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await sb().storage.from('id-documents').createSignedUrls(paths, 600);
  if (error) throw error;
  return Object.fromEntries((data ?? []).filter((d) => d.signedUrl).map((d) => [d.path ?? '', d.signedUrl as string]));
}

/** Approve or reject (reason required), then delete the ID photos from storage. */
export async function adminDecideVerification(userId: string, approve: boolean, reason?: string) {
  const paths = (check(await sb().rpc('admin_decide_verification', { p_user: userId, p_approve: approve, p_reason: reason ?? null })) ?? []) as string[];
  if (paths.length) {
    const { error } = await sb().storage.from('id-documents').remove(paths);
    if (error) throw new Error(`Decision saved, but the ID photos could not be deleted: ${error.message}`);
  }
}

/* ---------------------------------- reviews ---------------------------------- */

export type ReviewPageKind = 'photographer' | 'studio' | 'creator' | 'place' | 'agency' | 'model';
export type Review = {
  id: string;
  pageKind: ReviewPageKind;
  pageId: string;
  authorName: string;
  mine: boolean;
  rating: number;
  text: string;
  reply: string | null;
  replyAt: number | null;
  createdAt: number;
  updatedAt: number;
};
export type { Rating };

const toReview = (r: any, uid?: string): Review => ({
  id: r.id,
  pageKind: r.page_kind,
  pageId: r.page_id,
  authorName: r.author_name || '',
  mine: !!uid && r.author_id === uid,
  rating: r.rating,
  text: r.text ?? '',
  reply: r.reply,
  replyAt: r.reply_at ? Date.parse(r.reply_at) : null,
  createdAt: Date.parse(r.created_at),
  updatedAt: Date.parse(r.updated_at),
});

export async function fetchReviews(kind: ReviewPageKind, id: string, uid?: string): Promise<Review[]> {
  const rows = check(
    await sb().from('reviews').select('*').eq('page_kind', kind).eq('page_id', id).order('created_at', { ascending: false }).limit(200),
  ) as any[];
  // Authors and owners also see hidden reviews (RLS); show everyone else only visible ones.
  return rows.filter((r) => !r.hidden || r.author_id === uid).map((r) => toReview(r, uid));
}

export async function canReview(kind: ReviewPageKind, id: string): Promise<boolean> {
  return !!check(await sb().rpc('can_review', { p_kind: kind, p_id: id }));
}

/** Create my review, or update it (one per person per page). */
export async function saveReview(kind: ReviewPageKind, id: string, rating: number, text: string, existingId?: string) {
  if (existingId) check(await sb().from('reviews').update({ rating, text }).eq('id', existingId));
  else check(await sb().from('reviews').insert({ page_kind: kind, page_id: id, rating, text }));
}

export async function deleteReview(id: string) {
  check(await sb().from('reviews').delete().eq('id', id));
}

export async function replyToReview(id: string, reply: string) {
  check(await sb().from('reviews').update({ reply }).eq('id', id));
}

/** Average and count per page, for cards and sorting. */
export async function fetchRatings(): Promise<Map<string, Rating>> {
  const rows = check(await sb().from('review_stats').select('page_kind,page_id,average,count')) as any[];
  return new Map(rows.map((r) => [`${r.page_kind}:${r.page_id}`, { average: Number(r.average), count: r.count }]));
}

/* --------------------------------- analytics --------------------------------- */
// Counts only: no message text, no ID documents, and the visitor is a daily hashed id
// (see supabase/migrations/20261205000700_trust_safety.sql, part 8a).

export type TrackKind = 'view' | 'search' | 'feature';
export type TrackEvent = { kind: TrackKind; pageKind?: string; pageId?: string; source?: string; term?: string; region?: string };

export async function track(e: TrackEvent) {
  await sb().rpc('track', {
    p_kind: e.kind,
    p_page_kind: e.pageKind ?? null,
    p_page_id: e.pageId ?? null,
    p_source: e.source ?? null,
    p_term: e.term ?? null,
    p_region: e.region ?? null,
  });
}

export type PageStats = {
  views: number;
  visitors: number;
  whatsapp: number;
  instagram: number;
  inquiries: number;
  saves: number;
  rating: number | null;
  reviews: number;
  periodRating: number | null;
  periodReviews: number;
  daily: { day: string; views: number }[];
  sources: { source: string; count: number }[];
  terms: { term: string; count: number }[];
  /** Basic photographer and studio pages: only the view count (and rating) is filled in. */
  limited: boolean;
};

export async function pageStats(kind: string, id: string, days: number): Promise<PageStats> {
  const s = (check(await sb().rpc('page_stats', { p_kind: kind, p_id: id, p_days: days })) ?? {}) as any;
  const n = (v: unknown) => (v == null ? null : Number(v));
  return {
    views: s.views ?? 0,
    visitors: s.visitors ?? 0,
    whatsapp: s.whatsapp ?? 0,
    instagram: s.instagram ?? 0,
    inquiries: s.inquiries ?? 0,
    saves: s.saves ?? 0,
    rating: n(s.rating),
    reviews: s.reviews ?? 0,
    periodRating: n(s.period_rating),
    periodReviews: s.period_reviews ?? 0,
    daily: s.daily ?? [],
    sources: s.sources ?? [],
    terms: s.terms ?? [],
    limited: !!s.limited,
  };
}

/* ------------------------------ Pro perks ------------------------------ */

/** Pro: keep (or leave) the optional Featured spot on the home feed. */
export async function setPageFeatured(kind: ProKind, id: string, featured: boolean) {
  check(await sb().from(kind === 'photographer' ? 'photographers' : 'studios').update({ featured }).eq('id', id));
}

export async function setPageWatermark(kind: ProKind, id: string, watermark: Watermark) {
  check(await sb().from(kind === 'photographer' ? 'photographers' : 'studios').update({ watermark }).eq('id', id));
}

/** A location owner asks to have a live place featured; an admin arranges it. */
export async function requestPlaceFeature(placeId: string, note?: string) {
  check(await sb().rpc('request_place_feature', { p_place: placeId, p_note: note ?? null }));
}

export type FeatureStatus = { requests: { placeId: string; status: string; createdAt: number }[]; featured: Record<string, number> };

/** My feature requests and which of my places are featured now (until when). */
export async function myFeatureStatus(placeIds: string[]): Promise<FeatureStatus> {
  const c = sb();
  const [rows, feats] = await Promise.all([
    c.from('feature_requests').select('place_id,status,created_at').order('created_at', { ascending: false }).then(check),
    placeIds.length ? c.from('featured_places').select('place_id,featured_until').in('place_id', placeIds).then(check) : Promise.resolve([]),
  ]);
  return {
    requests: (rows as any[]).map((r) => ({ placeId: r.place_id, status: r.status, createdAt: new Date(r.created_at).getTime() })),
    featured: Object.fromEntries((feats as any[]).map((f) => [f.place_id, new Date(f.featured_until).getTime()])),
  };
}

export type AdminFeatured = {
  placeId: string;
  name: string;
  region: string;
  ownerName: string | null;
  requestId: string | null;
  note: string | null;
  requestedAt: number | null;
  featuredUntil: number | null;
};

export async function adminFeaturedPlaces(): Promise<AdminFeatured[]> {
  const rows = check(await sb().rpc('admin_featured_places')) as any[];
  const ms = (v: string | null) => (v ? new Date(v).getTime() : null);
  return rows.map((r) => ({
    placeId: r.place_id,
    name: r.name,
    region: r.region,
    ownerName: r.owner_name,
    requestId: r.request_id,
    note: r.note,
    requestedAt: ms(r.requested_at),
    featuredUntil: ms(r.featured_until),
  }));
}

/** Admins: feature a place for some days; 0 stops it. */
export async function adminFeaturePlace(placeId: string, days: number) {
  check(await sb().rpc('admin_feature_place', { p_place: placeId, p_days: days }));
}

export async function adminDeclineFeature(requestId: string) {
  check(await sb().rpc('admin_decline_feature', { p_request: requestId }));
}

export type AdminAnalytics = {
  usersByRole: Record<string, number>;
  users: number;
  signups: { day: string; count: number }[];
  topPages: { kind: string; id: string; views: number }[];
  topSearches: { term: string; count: number }[];
  topRegions: { region: string; count: number }[];
  features: Record<string, number>;
  whatsappTaps: number;
  inquiries: number;
  reportsOpen: number;
  reports: number;
  verificationQueue: number;
};

export async function adminAnalytics(days: number): Promise<AdminAnalytics> {
  const a = (check(await sb().rpc('admin_analytics', { p_days: days })) ?? {}) as any;
  return {
    usersByRole: a.users_by_role ?? {},
    users: a.users ?? 0,
    signups: a.signups ?? [],
    topPages: a.top_pages ?? [],
    topSearches: a.top_searches ?? [],
    topRegions: a.top_regions ?? [],
    features: a.features ?? {},
    whatsappTaps: a.whatsapp_taps ?? 0,
    inquiries: a.inquiries ?? 0,
    reportsOpen: a.reports_open ?? 0,
    reports: a.reports ?? 0,
    verificationQueue: a.verification_queue ?? 0,
  };
}

/* ---------------------------- smarter search (Section 9) ---------------------------- */

export type SearchAlias = { id: string; alias: string; target: string };

/** Other names admins added (the app has its built-in list too). */
export async function searchAliases(): Promise<SearchAlias[]> {
  const rows = check(await sb().from('search_aliases').select('id, alias, target').order('target').limit(2000)) as any[];
  return rows.map((r) => ({ id: r.id, alias: r.alias, target: r.target }));
}

export async function addSearchAlias(alias: string, aliasNorm: string, target: string): Promise<SearchAlias> {
  const r = check(await sb().from('search_aliases').insert({ alias, alias_norm: aliasNorm, target }).select('id, alias, target').single()) as any;
  return { id: r.id, alias: r.alias, target: r.target };
}

export async function deleteSearchAlias(id: string): Promise<void> {
  check(await sb().from('search_aliases').delete().eq('id', id));
}

/** Fuzzy place search on the server (pg_trgm): ids of live places, best first. */
export async function searchPlaces(terms: string[][]): Promise<string[]> {
  const rows = check(await sb().rpc('search_places', { p_terms: terms.slice(0, 8), p_limit: 50 })) as any[];
  return rows.map((r) => r.place_id as string);
}

/* ---------------------------- photo checks (Section 9) ---------------------------- */

export type PhotoTable = 'portfolio_photos' | 'place_photos';
export type QueuedPhoto = {
  table: PhotoTable;
  id: string;
  url: string;
  thumbUrl: string | null;
  pageKind: string;
  pageId: string;
  pageName: string | null;
  moderation: 'pending' | 'flagged';
  labels: Record<string, string> | null;
  createdAt: number;
};

export async function photoModerationOn(): Promise<boolean> {
  const rows = check(await sb().from('app_settings').select('value').eq('key', 'photo_moderation')) as { value: unknown }[];
  return rows[0]?.value === 'on';
}

export async function setPhotoModeration(on: boolean): Promise<void> {
  check(await sb().from('app_settings').upsert({ key: 'photo_moderation', value: on ? 'on' : 'off', updated_at: new Date().toISOString() }));
}

export async function adminPhotoQueue(): Promise<QueuedPhoto[]> {
  const rows = check(await sb().rpc('admin_photo_queue')) as any[];
  return rows.map((r) => ({
    table: r.photo_table,
    id: r.photo_id,
    url: r.url,
    thumbUrl: r.thumb_url,
    pageKind: r.page_kind,
    pageId: r.page_id,
    pageName: r.page_name,
    moderation: r.moderation,
    labels: r.moderation_labels ?? r.labels ?? null,
    createdAt: new Date(r.created_at).getTime(),
  }));
}

/** Approve (show it) or remove a photo; a removed photo's files are deleted too. */
export async function adminDecidePhoto(table: PhotoTable, id: string, approve: boolean): Promise<void> {
  const path = check(await sb().rpc('admin_decide_photo', { p_table: table, p_id: id, p_approve: approve })) as string | null;
  if (!approve && path) await removeStoredPhoto(table === 'portfolio_photos' ? 'portfolio' : 'places', path).catch(() => {});
}

/* ---------------------------- feedback (Section 9) ---------------------------- */

export type FeedbackKind = 'bug' | 'idea' | 'other';
export type FeedbackInput = { kind: FeedbackKind; message: string; appVersion?: string; platform?: string; language?: string };
export type AdminFeedback = FeedbackInput & { id: string; status: 'new' | 'done'; createdAt: number; name: string | null; email: string | null };

export async function sendFeedback(f: FeedbackInput): Promise<void> {
  check(
    await sb().from('feedback').insert({ kind: f.kind, message: f.message, app_version: f.appVersion ?? null, platform: f.platform ?? null, language: f.language ?? null }),
  );
}

export async function adminFeedback(status: 'new' | 'done' | null): Promise<AdminFeedback[]> {
  const rows = check(await sb().rpc('admin_feedback', { p_status: status })) as any[];
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    message: r.message,
    appVersion: r.app_version ?? undefined,
    platform: r.platform ?? undefined,
    language: r.language ?? undefined,
    status: r.status,
    createdAt: new Date(r.created_at).getTime(),
    name: r.name,
    email: r.email,
  }));
}

export async function adminSetFeedbackStatus(id: string, status: 'new' | 'done'): Promise<void> {
  check(await sb().from('feedback').update({ status }).eq('id', id));
}

/** The claim code of an unclaimed page ("This is my business – claim this page"). */
export async function claimCodeForPage(kind: 'photographer' | 'studio' | 'place', id: string): Promise<string> {
  return check(await sb().rpc('claim_code_for_page', { p_kind: kind, p_id: id })) as string;
}

/* ------------------------- plans and fees (owner's rules, 9 Dec 2026) ------------------------- */

/** How many paid listing posts ($5 each) I have left. */
export async function fetchListingCredits(uid: string): Promise<number> {
  const { data, error } = await sb().from('listing_credits').select('credits').eq('user_id', uid).maybeSingle();
  if (error) throw error;
  return (data as { credits: number } | null)?.credits ?? 0;
}

export type AdminPlanRow = {
  pageKind: ProKind | 'agency';
  pageId: string;
  name: string;
  ownerName: string | null;
  plan: 'basic' | 'trial' | 'paid';
  tier: 'starter' | 'plus' | 'premium' | 'house' | null;
  trialEnd?: number;
  periodEnd?: number;
  store: string | null;
  sellingUnlocked: boolean;
  listingCredits: number;
};

export async function adminPlans(): Promise<AdminPlanRow[]> {
  const { data, error } = await sb().rpc('admin_plans');
  if (error) throw error;
  return ((data ?? []) as any[]).map((r) => ({
    pageKind: r.page_kind,
    pageId: r.page_id,
    name: r.name ?? r.page_id,
    ownerName: r.owner_name,
    plan: r.plan,
    tier: r.tier,
    trialEnd: ms(r.trial_end),
    periodEnd: ms(r.current_period_end),
    store: r.store,
    sellingUnlocked: !!r.selling_unlocked,
    listingCredits: r.listing_credits ?? 0,
  }));
}

/** Paid outside the app: switch a plan level on for some months (0 ends the plan). */
export async function adminSetPlan(kind: ProKind | 'agency', id: string, tier: string, months: number) {
  check(await sb().rpc('admin_set_plan', { p_kind: kind, p_page: id, p_tier: tier, p_months: months }));
}

export async function adminSetSelling(kind: ProKind, id: string, on: boolean) {
  check(await sb().rpc('admin_set_selling', { p_kind: kind, p_page: id, p_on: on }));
}

export async function adminFindUser(email: string): Promise<{ userId: string; name: string | null; credits: number } | null> {
  const { data, error } = await sb().rpc('admin_find_user', { p_email: email });
  if (error) throw error;
  const r = ((data ?? []) as any[])[0];
  return r ? { userId: r.user_id, name: r.full_name, credits: r.credits ?? 0 } : null;
}

export async function adminAddListingCredits(userId: string, count: number): Promise<number> {
  const { data, error } = await sb().rpc('admin_add_listing_credits', { p_user: userId, p_count: count });
  if (error) throw error;
  return data as number;
}

// ---------- Admin: edit places ----------

export type AdminPlaceRow = {
  id: string; name: string; region: string | null; type: string | null; status: string; hidden: boolean | null;
};
export type AdminPlaceEdit = {
  name: string; name_ar: string | null; description: string | null; description_ar: string | null;
  region: string | null; type: string | null; hours: string | null; best_time: string | null; best_time_ar: string | null;
  warning: string | null; warning_ar: string | null; entry_status: 'free' | 'paid' | 'check' | null;
  entry_fee: string | null; entry_fee_ar: string | null; hidden_gem: boolean | null; hidden: boolean | null;
  is_rental?: boolean | null; price_kind?: string | null; price_amount?: number | null; price_day?: number | null; max_people?: number | null;
  styles?: string[] | null; environment?: string | null; suitable_for?: string[] | null; features?: string[] | null;
  facilities?: string | null; facilities_ar?: string | null;
};
const ADMIN_PLACE_FIELDS =
  'name,name_ar,description,description_ar,region,type,hours,best_time,best_time_ar,warning,warning_ar,entry_status,entry_fee,entry_fee_ar,hidden_gem,hidden,is_rental,price_kind,price_amount,price_day,max_people,styles,environment,suitable_for,features,facilities,facilities_ar';

/** Admin: places whose name (English or Arabic) contains the text; the latest first when empty. */
export async function adminSearchPlaces(text: string, hiddenOnly = false): Promise<AdminPlaceRow[]> {
  let q = sb().from('places').select('id,name,region,type,status,hidden').order('updated_at', { ascending: false }).limit(hiddenOnly ? 300 : 50);
  if (hiddenOnly) q = q.eq('hidden', true);
  const s = text.trim().replace(/[%,()]/g, ' ');
  if (s) q = q.or(`name.ilike.%${s}%,name_ar.ilike.%${s}%`);
  return check(await q) as AdminPlaceRow[];
}

export async function adminGetPlace(id: string): Promise<AdminPlaceEdit> {
  return check(await sb().from('places').select(ADMIN_PLACE_FIELDS).eq('id', id).single()) as unknown as AdminPlaceEdit;
}

/** Admin: how many things wait for an admin (green dot on Admin dashboard; owner, 22 Dec 2026). */
export async function adminPending(): Promise<number> {
  const { data, error } = await sb().rpc('admin_pending');
  return error ? 0 : Number(data ?? 0);
}

/** Admin: delete a place for good (owner, 22 Dec 2026: "remove or display" hidden places). */
export async function adminDeletePlace(id: string): Promise<void> {
  check(await sb().from('places').delete().eq('id', id));
}

export async function adminUpdatePlace(id: string, patch: Partial<AdminPlaceEdit>): Promise<void> {
  check(await sb().from('places').update(patch).eq('id', id));
}

/** Admin → Users: every account with its details (owner, 12 Dec 2026). */
export type AdminUser = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: string[];
  language: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  accountStatus: string | null;
  idVerified: boolean;
  pages: { kind: string; id: string; name: string; plan: string | null; tier: string | null }[];
};

export async function adminUsers(): Promise<AdminUser[]> {
  const rows = (check(await sb().rpc('admin_users')) ?? []) as any[];
  return rows.map((r) => ({
    id: r.id,
    fullName: r.full_name ?? '',
    email: r.email ?? null,
    phone: r.phone ?? null,
    roles: r.roles ?? [],
    language: r.language ?? null,
    createdAt: r.created_at,
    lastSignInAt: r.last_sign_in_at ?? null,
    accountStatus: r.account_status ?? null,
    idVerified: !!r.id_verified,
    pages: r.pages ?? [],
  }));
}

/** Owner (31 Dec 2026): an admin removes a place photo from the full-screen view. Hidden, not deleted, so it can come back. */
export async function hidePlacePhoto(placeId: string, url: string) {
  const rows = check(await sb().from('place_photos').update({ hidden: true }).eq('place_id', placeId).eq('url', url).select('id')) as unknown[];
  if (!rows?.length) throw new Error('Photo not found');
}
