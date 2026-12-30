/**
 * Regions of Lebanon, grouped by governorate (muhafaza). A place belongs to one district;
 * a filter or a photographer's coverage can name a whole governorate.
 * Values stay in English in the database; labels are translated (options.* in the i18n files).
 */
export const REGION_GROUPS = {
  Beirut: ['Beirut'],
  'Mount Lebanon': ['Metn', 'Keserwan', 'Jounieh', 'Byblos', 'Chouf', 'Aley', 'Baabda'],
  North: ['Batroun', 'Tripoli', 'Koura', 'Bcharre', 'Qadisha Valley', 'Ehden / Zgharta', 'Tannourine', 'Minieh-Danniyeh'],
  Akkar: ['Akkar'],
  Bekaa: ['Zahle', 'Rashaya', 'West Bekaa'],
  'Baalbek-Hermel': ['Baalbek', 'Hermel'],
  South: ['Saida', 'Jezzine', 'Tyre'],
  Nabatieh: ['Nabatieh', 'Marjayoun', 'Hasbaya', 'Bint Jbeil'],
} as const;
export type Governorate = keyof typeof REGION_GROUPS;
export type District = (typeof REGION_GROUPS)[Governorate][number];
export const GOVERNORATES = Object.keys(REGION_GROUPS) as Governorate[];

/** Governorates followed by their districts, in map order (Beirut, Mount Lebanon, Metn, …). */
export const REGIONS = GOVERNORATES.flatMap((g) => [g, ...REGION_GROUPS[g].filter((d) => d !== g)]) as readonly (Governorate | District)[];
export type Region = Governorate | District;

export const isGovernorate = (r: string): r is Governorate => r in REGION_GROUPS;
export const governorateOf = (r: Region): Governorate =>
  isGovernorate(r) ? r : (GOVERNORATES.find((g) => (REGION_GROUPS[g] as readonly string[]).includes(r)) as Governorate);

/**
 * Does `value` (a place's district, or a region a pro covers) fall under the `filter`?
 * "Mount Lebanon" matches Chouf; a photographer covering "North" matches a Batroun search.
 */
export function regionMatches(filter: Region | null | undefined, value: Region | null | undefined): boolean {
  if (!filter) return true;
  if (!value) return false;
  if (filter === value) return true;
  if (isGovernorate(filter) && governorateOf(value) === filter) return true;
  if (isGovernorate(value) && governorateOf(filter) === value) return true;
  return false;
}

export const PLACE_TYPES = [
  'Rooftop',
  'Beach',
  'Nature',
  'Heritage',
  'Street',
  'Café',
  'Villa',
  'Apartment',
  'Yacht',
  // Owner (22 Dec 2026): more location categories.
  'Garden',
  'Hotel',
  'Chalet',
  'Vineyard',
] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

export const SPECIALTIES = [
  'Wedding',
  'Newborn',
  'Portrait',
  'Family',
  'Fashion',
  'Product',
  'Events',
  'Food',
  'Real estate',
] as const;
export type Specialty = (typeof SPECIALTIES)[number];

export const CONTENT_TYPES = ['Fashion', 'Lifestyle', 'Food', 'Travel', 'Beauty', 'Fitness', 'Tech'] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export type Coords = { latitude: number; longitude: number };

export type Price =
  | { kind: 'free' }
  | { kind: 'hourly'; amount: number }
  | { kind: 'daily'; amount: number }
  | { kind: 'ask' };

export type Access = 'public' | 'private' | 'permission';
export type ListingStatus = 'draft' | 'under_review' | 'live' | 'paused';

/**
 * A photo of a place. Imported photos (scripts/import_place_photos.ts) carry their credit:
 * author, licence and source page, shown under the photo. Photos uploaded by the owner or a
 * pro have only url (and thumbUrl once uploaded).
 */
export type PlaceImage = {
  /** Full photo (1600px), for the place screen. */
  url: string;
  /** 400px version, for lists and small thumbnails. */
  thumbUrl?: string;
  author?: string;
  license?: string;
  licenseUrl?: string;
  sourceUrl?: string;
  source?: 'wikimedia' | 'unsplash' | 'pexels' | 'community';
};

export type Place = {
  id: string;
  name: string;
  region: Region;
  type: PlaceType;
  images: PlaceImage[];
  description: string;
  access: Access;
  price: Price;
  hours?: string;
  parking?: boolean;
  maxPeople?: number;
  rules?: string;
  coords: Coords;
  /** For private places, the owner chooses whether the exact pin is shown. */
  exactLocationVisible: boolean;
  isRental: boolean;
  ownerId?: string;
  hiddenGem?: boolean;
  /** Featured on the home feed until this time (an admin sets it when the owner asks). */
  /** Short public link: snapspotter.app/place/<slug>. */
  slug?: string;
  /** Made by an admin and not claimed yet. */
  unclaimed?: boolean;
  featuredUntil?: number;
  isNew?: boolean;
  status: ListingStatus;
  /** Owner listings: the $5 post was paid (one listing credit used). */
  listingPaid?: boolean;
  minBookingHours?: number;
  allowsCommercial?: boolean;
  allowsVideo?: boolean;
  allowsCrew?: boolean;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
  /** From the server: the page has a WhatsApp number / Instagram (fetched when tapped). */
  hasWhatsapp?: boolean;
  hasInstagram?: boolean;
  /** Visitor info: best time to come, how busy it gets, permits needed. */
  bestTime?: string;
  crowd?: 'quiet' | 'medium' | 'busy';
  permitNote?: string;
  /** Entry for visitors (owner's list, 9 Dec 2026): free, paid (fee text), or price to be checked. */
  entryStatus?: 'free' | 'paid' | 'check';
  entryFee?: string;
  entryFeeAr?: string;
  /** Safety or access warning (e.g. military area, closed road, no swimming). */
  warning?: string;
  /** Arabic versions of the texts above, shown when the app is in Arabic (see src/lib/localized.ts). */
  nameAr?: string;
  descriptionAr?: string;
  rulesAr?: string;
  bestTimeAr?: string;
  permitNoteAr?: string;
  warningAr?: string;
  rating?: Rating;
  /** Owner (22 Dec 2026): location details and filters; owners set their own prices. */
  priceDay?: number;
  styles?: LocationStyle[];
  environment?: LocationEnvironment;
  suitableFor?: LocationUse[];
  features?: LocationFeature[];
  facilities?: string;
  facilitiesAr?: string;
};

export const LOCATION_STYLES = ['luxury', 'vintage', 'modern', 'minimalist', 'bohemian', 'rustic'] as const;
export type LocationStyle = (typeof LOCATION_STYLES)[number];
export const LOCATION_ENVIRONMENTS = ['indoor', 'outdoor', 'both'] as const;
export type LocationEnvironment = (typeof LOCATION_ENVIRONMENTS)[number];
export const LOCATION_USES = ['bridal', 'fashion', 'product', 'lifestyle', 'reels', 'music_videos'] as const;
export type LocationUse = (typeof LOCATION_USES)[number];
export const LOCATION_FEATURES = ['natural_light', 'pool', 'sea_view', 'mountain_view', 'parking'] as const;
export type LocationFeature = (typeof LOCATION_FEATURES)[number];

export type Package = { name: string; price: number; duration: string; includes: string };

/** Average stars and number of visible reviews. */
export type Rating = { average: number; count: number };

export type PhotographerCategory = 'photography' | 'filmmaking';

export type Photographer = {
  id: string;
  name: string;
  avatar: string;
  bio: string;
  regions: Region[];
  specialties: Specialty[];
  portfolio: string[];
  startingPrice: number | null;
  packages: Package[];
  studioId?: string;
  /** Owner (13 Dec 2026): film makers have their own section; their page also lists video links. */
  category?: PhotographerCategory;
  videoLinks?: string[];
  coords: Coords;
  /** Google Maps link set by the photographer (optional). */
  mapsUrl?: string;
  /** coords is a real spot set by the photographer, not a region centre. */
  pinSet?: boolean;
  hasWhatsapp?: boolean;
  hasInstagram?: boolean;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
  /** The owner's ID was checked by SnapSpotter. */
  verified?: boolean;
  rating?: Rating;
  /** On the free trial or a paid plan: Pro badge, ranks higher. */
  pro?: boolean;
  /** Paid Premium plan: blue tick beside the name. */
  premium?: boolean;
  /** Top of search (photographer $40 plan). */
  top?: boolean;
  /** A Pro page that keeps its (optional) Featured spot on the home feed. */
  featured?: boolean;
  watermark?: Watermark;
  /** Short public link: snapspotter.app/p/<slug>. */
  slug?: string;
  /** Made by an admin and not claimed yet: shows "This is my business – claim this page". */
  unclaimed?: boolean;
};

export type Studio = {
  id: string;
  name: string;
  address: string;
  region: Region;
  images: string[];
  equipment: string[];
  backdrops: string[];
  hours: string;
  offersRental: boolean;
  offersSessions: boolean;
  rentalPricePerHour: number | null;
  sessionPrice: number | null;
  /** Type of shoot (owner, 22 Dec 2026), same list as photographers. */
  specialties?: Specialty[];
  photographerId?: string;
  coords: Coords;
  /** Google Maps link set by the studio. */
  mapsUrl?: string;
  /** coords is the studio's real spot, not just its region's centre. */
  pinSet?: boolean;
  hasWhatsapp?: boolean;
  hasInstagram?: boolean;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
  verified?: boolean;
  rating?: Rating;
  /** On the free trial or a paid plan: Pro badge, ranks higher. */
  pro?: boolean;
  /** Paid Premium plan: blue tick beside the name. */
  premium?: boolean;
  /** Top of search (photographer $40 plan). */
  top?: boolean;
  /** A Pro page that keeps its (optional) Featured spot on the home feed. */
  featured?: boolean;
  watermark?: Watermark;
  /** Short public link: snapspotter.app/p/<slug>. */
  slug?: string;
  /** Made by an admin and not claimed yet: shows "This is my business – claim this page". */
  unclaimed?: boolean;
};

export type Creator = {
  id: string;
  name: string;
  avatar: string;
  region: Region;
  contentTypes: ContentType[];
  instagram?: string;
  whatsapp?: string;
  tiktok?: string;
  /** Owner (30 Dec 2026): followers as stated by the influencer. */
  instagramFollowers?: number;
  tiktokFollowers?: number;
  hasWhatsapp?: boolean;
  hasInstagram?: boolean;
  samples: string[];
  bio: string;
  openToCollab: boolean;
  verified?: boolean;
  rating?: Rating;
  /** Owner (13 Dec 2026): blue tick (3 free months, then $10/month); ticked influencers are listed first. */
  tick?: boolean;
};

export type RequestKind = 'photographer' | 'studio_rental' | 'studio_session' | 'location' | 'collaboration';

/**
 * Kept only because older saved inquiries have it. Inquiries have no statuses in the app:
 * booking, price and payment are agreed on WhatsApp (PLAN.md, Section 8).
 */
export type RequestStatus = 'pending' | 'offer_received' | 'confirmed' | 'declined' | 'cancelled' | 'completed';

export type Offer = { price: number; date: string; includes: string };

export type BookingRequest = {
  id: string;
  kind: RequestKind;
  targetId: string;
  targetName: string;
  targetImage: string;
  /** 'sent' = I asked someone; 'received' = someone asked me (pro side). */
  direction: 'sent' | 'received';
  fromName: string;
  serviceType: string;
  date: string;
  time: string;
  durationHours: number;
  people: number;
  shootLocation?: string;
  budget?: string;
  notes?: string;
  /** Collaboration only */
  compensation?: 'paid' | 'barter';
  status: RequestStatus;
  offer?: Offer;
  createdAt: number;
  conversationId?: string;
};

export type Message = { id: string; fromMe: boolean; text: string; at: number };

export type Conversation = {
  id: string;
  withName: string;
  withAvatar: string;
  /** Which page or booking the conversation started from. */
  context: string;
  isCollaboration?: boolean;
  messages: Message[];
};

export type Role = 'explorer' | 'photographer' | 'studio' | 'creator' | 'location_owner' | 'agency' | 'model';

export type User = {
  fullName: string;
  email: string;
  countryCode: string;
  phone: string;
  verified: boolean;
  roles: Role[];
  language: 'en' | 'ar';
  isAdmin?: boolean;
};

export type PortfolioPhoto = {
  id: string;
  uri: string;
  published: boolean;
  /** Supabase Storage path once uploaded. */
  storagePath?: string;
  /** Automatic photo check (Section 9): only 'ok' photos are shown to others. */
  moderation?: 'pending' | 'ok' | 'flagged';
};

export type ProStatus = 'draft' | 'under_review' | 'published';

export type Subscription = {
  /** basic: no plan (5 photos) · trial: the 2 free months · paid: a plan level below. */
  plan: 'basic' | 'trial' | 'paid';
  trialUsed: boolean;
  trialStart?: number;
  trialEnd?: number;
  /** Plan level when paid (src/lib/plans.ts). */
  /** 'house': SnapSpotter's own pages (owner, 9 Dec 2026), no limits, given by an admin only. */
  tier?: 'starter' | 'plus' | 'premium' | 'house' | null;
  /** Paid the one-time $10 to sell during the free months. */
  sellingUnlocked?: boolean;
  periodEnd?: number;
  /** 'manual' when an admin switched the plan on (paid outside the app). */
  store?: string | null;
};

export type ProPage = {
  status: ProStatus;
  photos: PortfolioPhoto[];
  coverId?: string;
  subscription: Subscription;
  views: number;
  inquiriesDuringTrial: number;
  /** Pro only: show this page in the Featured spot on the home feed (on unless turned off). */
  featured?: boolean;
  /** Mark shown on the page's portfolio photos. */
  watermark?: Watermark;
  /** Short public link: snapspotter.app/p/<slug> (set by the server). */
  slug?: string;
};

/** Optional mark on portfolio photos: none, the page's name, or "SnapSpotter". */
export const WATERMARKS = ['off', 'name', 'snapspotter'] as const;
export type Watermark = (typeof WATERMARKS)[number];

export type MyPhotographerProfile = ProPage & {
  displayName: string;
  category?: PhotographerCategory;
  videoLinks?: string[];
  avatar?: string;
  bio: string;
  regions: Region[];
  specialties: Specialty[];
  startingPrice: string;
  packages: Package[];
  whatsapp?: string;
  instagram?: string;
  /** Optional Google Maps link of the photographer's studio / office / place. */
  mapsUrl?: string;
  /** Exact spot; null = only the first region. */
  pin?: Coords | null;
};

export type MyStudioProfile = ProPage & {
  name: string;
  address: string;
  region: Region | null;
  equipment: string;
  backdrops: string;
  hours: string;
  offersRental: boolean;
  offersSessions: boolean;
  rentalPricePerHour: string;
  sessionPrice: string;
  specialties?: Specialty[];
  linkPhotographer: boolean;
  whatsapp?: string;
  instagram?: string;
  /** The studio's own Google Maps link (optional). */
  mapsUrl?: string;
  /** The studio's exact spot ("Use my current location" or read from the link); null = only its region. */
  pin?: Coords | null;
};

export type MyCreatorProfile = {
  avatar?: string;
  region: Region | null;
  contentTypes: ContentType[];
  instagram: string;
  whatsapp?: string;
  tiktok: string;
  instagramFollowers?: number;
  tiktokFollowers?: number;
  bio: string;
  samples: string[];
  openToCollab: boolean;
  /** Blue tick shows until then (ms). */
  tickUntil?: number;
  tickSource?: 'trial' | 'paid' | 'admin';
};

export type SavedKind = 'place' | 'photographer' | 'studio' | 'creator';
export type SavedItem = { kind: SavedKind; id: string };
