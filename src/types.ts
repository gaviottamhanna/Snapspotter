export const REGIONS = [
  'Beirut',
  'Mount Lebanon',
  'Jounieh',
  'Byblos',
  'Batroun',
  'Tripoli',
  'Chouf',
  'Bekaa',
  'Zahle',
  'Baalbek',
  'Rashaya',
  'Saida',
  'Tyre',
] as const;
export type Region = (typeof REGIONS)[number];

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

export type Place = {
  id: string;
  name: string;
  region: Region;
  type: PlaceType;
  images: string[];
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
  isNew?: boolean;
  status: ListingStatus;
  minBookingHours?: number;
  allowsCommercial?: boolean;
  allowsVideo?: boolean;
  allowsCrew?: boolean;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
};

export type Package = { name: string; price: number; duration: string; includes: string };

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
  coords: Coords;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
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
  photographerId?: string;
  coords: Coords;
  /** WhatsApp number as 961XXXXXXXX (see src/lib/contactFormat.ts). */
  whatsapp?: string;
  /** Instagram username without @. */
  instagram?: string;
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
  samples: string[];
  bio: string;
  openToCollab: boolean;
};

export type RequestKind = 'photographer' | 'studio_rental' | 'studio_session' | 'location' | 'collaboration';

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

export type Role = 'explorer' | 'photographer' | 'studio' | 'creator' | 'location_owner';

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

export type PortfolioPhoto = { id: string; uri: string; published: boolean; /** Supabase Storage path once uploaded. */ storagePath?: string };

export type ProStatus = 'draft' | 'under_review' | 'published';

export type Subscription = {
  plan: 'basic' | 'trial' | 'paid';
  trialUsed: boolean;
  trialStart?: number;
  trialEnd?: number;
};

export type ProPage = {
  status: ProStatus;
  photos: PortfolioPhoto[];
  coverId?: string;
  subscription: Subscription;
  views: number;
  inquiriesDuringTrial: number;
};

export type MyPhotographerProfile = ProPage & {
  displayName: string;
  avatar?: string;
  bio: string;
  regions: Region[];
  specialties: Specialty[];
  startingPrice: string;
  packages: Package[];
  whatsapp?: string;
  instagram?: string;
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
  linkPhotographer: boolean;
  whatsapp?: string;
  instagram?: string;
};

export type MyCreatorProfile = {
  avatar?: string;
  region: Region | null;
  contentTypes: ContentType[];
  instagram: string;
  whatsapp?: string;
  tiktok: string;
  bio: string;
  samples: string[];
  openToCollab: boolean;
};

export type SavedKind = 'place' | 'photographer' | 'studio' | 'creator';
export type SavedItem = { kind: SavedKind; id: string };
