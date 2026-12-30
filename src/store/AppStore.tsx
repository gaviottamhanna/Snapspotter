import AsyncStorage from '@react-native-async-storage/async-storage';
import { REVIEW_EMAIL, isReviewEmail } from '../lib/review';
import { BASIC_PHOTO_LIMIT, LISTING_PRICE, limitsOf, type Tier } from '../lib/plans';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Application from 'expo-application';
import { Alert, AppState } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CREATORS, PHOTOGRAPHERS, PLACES, REGION_CENTERS, STUDIOS } from '../data/mock';
import { language as appLanguage, t, tOpt } from '../i18n';
import { formatDay as formatDayText } from '../components/ui';
import { demoAdminAnalytics, demoPageStats } from './demoStats';
import { newId } from '../lib/ids';
import { onReconnect } from '../lib/network';
import { DEFAULT_USD_LBP_RATE, priceDisplay } from '../lib/price';
import { registerForPush, unregisterPush } from '../lib/push';
import { initPurchases, onEntitlements, purchasesEnabled, type Entitlements } from '../lib/purchases';
import * as remote from '../lib/remote';
import { isLocalUri } from '../lib/upload';
import { BUILT_IN_ALIASES, normalize, searchTerms, setExtraAliases } from '../lib/searchText';
import { phoneE164 } from '../lib/contactFormat';
import { backendEnabled, supabase } from '../lib/supabase';
import { outbox, type Job } from '../lib/sync';
import type {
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
  PortfolioPhoto,
  ProPage,
  Role,
  SavedItem,
  SavedKind,
  Studio,
  User,
  Watermark,
} from '../types';
import { placeThumb } from '../lib/images';

/* ----------------------------- business rules ----------------------------- */
// The same rules are enforced by the database (supabase/migrations); these copies
// let the app explain a limit before the server refuses it.

// Plan levels, prices and limits: src/lib/plans.ts (owner's rules of 9 Dec 2026).
export { BASIC_PHOTO_LIMIT };
/** Free months: the cap that stops a script from filling storage. */
export const PAID_PHOTO_LIMIT = 1000;
export const TRIAL_DAYS = 60; // the 2 free months
/** Demo mode only (no Supabase keys): the code that "verifies" an email. */
export const DEMO_CODE = '123456';
export { backendEnabled, purchasesEnabled };

// Ids of my own pages as the app refers to them. The server ids are remote.pageId(kind, uid).
export const MY_PHOTOGRAPHER_ID = 'me-photographer';
export const MY_STUDIO_ID = 'me-studio';
export const MY_CREATOR_ID = 'me-creator';

/** How a sign-in code is sent: the person chooses. */
export type CodeChannel = 'email' | 'sms' | 'whatsapp';
type PendingAuth = { channel: CodeChannel; to: string; signup: boolean; meta?: Record<string, string> };
/** Shortest password the app accepts (owner, 21 Dec 2026: log in with a password). */
export const PASSWORD_MIN = 8;

export const photoLimit = (p: ProPage, kind: ProKind = 'photographer') => limitsOf(kind, p.subscription).photos;
export const publishedCount = (p: ProPage) => p.photos.filter((x) => x.published).length;

export type ProKind = 'photographer' | 'studio';
export type ConversationTarget = { kind: 'photographer' | 'studio' | 'creator' | 'place'; id: string };

/* --------------------------------- state ---------------------------------- */

type State = {
  user: User | null;
  /** Supabase user id once signed in (live mode). */
  authUid: string | null;
  serverAdmin: boolean;
  saved: SavedItem[];
  requests: BookingRequest[];
  conversations: Conversation[];
  photographer: MyPhotographerProfile | null;
  studio: MyStudioProfile | null;
  creator: MyCreatorProfile | null;
  myLocations: Place[];
  /** Demo mode: admin overrides for Hidden Gems. */
  hiddenGemOverrides: Record<string, boolean>;
  /** Visitor info set by an admin: kept here in demo mode, and until the server list reloads when live. */
  placeInfoOverrides: Record<string, remote.PlaceInfo>;
  /** Demo mode: featured places (until when) and feature requests, kept on the phone. */
  placeFeatured: Record<string, number>;
  /** Other search names added by admins (cached from the server, or kept here in demo mode). */
  searchAliases: remote.SearchAlias[];
  /** Demo mode: automatic photo checks switched on (live: app_settings photo_moderation). */
  demoPhotoModeration: boolean;
  /** Demo mode: feedback sent from this phone (live: the feedback table). */
  demoFeedback: remote.AdminFeedback[];
  featureRequests: { placeId: string; note?: string; status: 'open' | 'done' | 'declined'; createdAt: number }[];
  /** Demo mode: the phone number was confirmed with a code. */
  demoPhoneVerified: boolean;
  /** Show an approximate LBP amount next to USD prices (a setting on this phone). */
  showLbp: boolean;
  billingIssue: Partial<Record<ProKind, boolean>>;
  /** People I blocked, and the pages / places / conversations of theirs to hide right away. */
  blocked: BlockedEntry[];
  /** My ID check. Demo mode also keeps the chosen photos so the admin screen can show them. */
  verification: remote.MyVerification & { demoFiles?: { front: string; back: string; selfie: string } };
  /** Demo mode only: reviews kept on the phone. Live reviews come from the server. */
  reviews: remote.Review[];
};

export type BlockedEntry = { userId: string; name: string; blockedAt: number; hide: string[] };
export type SafetyTarget = { kind: remote.ReportKind; id: string; name: string };

const emptyPro = (): ProPage => ({
  status: 'draft',
  photos: [],
  // Free months start with the account (the server sets the exact dates from the account's sign-up).
  subscription: { plan: 'trial', trialUsed: true, trialStart: Date.now(), trialEnd: Date.now() + TRIAL_DAYS * 86400000 },
  views: 0,
  inquiriesDuringTrial: 0,
});

const now = () => Date.now();

const blankState = (): State => ({
  user: null,
  authUid: null,
  serverAdmin: false,
  saved: [],
  conversations: [],
  requests: [],
  photographer: null,
  studio: null,
  creator: null,
  myLocations: [],
  hiddenGemOverrides: {},
  placeInfoOverrides: {},
  placeFeatured: {},
  searchAliases: [],
  demoPhotoModeration: false,
  demoFeedback: [],
  featureRequests: [],
  demoPhoneVerified: false,
  showLbp: false,
  billingIssue: {},
  blocked: [],
  verification: { status: 'not_submitted', reason: null, submittedAt: null, decidedAt: null },
  reviews: [],
});

/** Demo mode starts with one sample conversation so Messages and My Requests aren't empty. */
const seedState = (): State => {
  if (backendEnabled) return blankState();
  const convId = 'conv-seed';
  return {
    ...blankState(),
    conversations: [
      {
        id: convId,
        withName: 'Gaviotta Studios',
        withAvatar: '',
        context: 'Request: Studio rental',
        messages: [
          { id: 'm1', fromMe: true, text: 'Hi! Is the white cyclorama free next Saturday morning?', at: now() - 86400000 },
          { id: 'm2', fromMe: false, text: 'Yes it is. I sent you an offer for 3 hours.', at: now() - 80000000 },
        ],
      },
    ],
    requests: [
      {
        id: 'req-seed',
        kind: 'studio_rental',
        targetId: 's1',
        targetName: 'Gaviotta Studios',
        targetImage: '',
        direction: 'sent',
        fromName: 'You',
        serviceType: 'Studio rental',
        date: '2026-12-12',
        time: '10:00',
        durationHours: 3,
        people: 3,
        status: 'pending',
        createdAt: now() - 86400000,
        conversationId: convId,
      },
    ],
  };
};

/** Demo mode: inquiries a pro receives once their page is published. */
const demoInquiries = (kind: ProKind, targetName: string): BookingRequest[] => [
  {
    id: newId(),
    kind: kind === 'photographer' ? 'photographer' : 'studio_session',
    targetId: kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID,
    targetName,
    targetImage: '',
    direction: 'received',
    fromName: 'Rita Azar',
    serviceType: kind === 'photographer' ? 'Portrait' : 'Photoshoot',
    date: '2026-12-18',
    time: '16:00',
    durationHours: 2,
    people: 2,
    shootLocation: 'Raouche',
    budget: '$150',
    notes: 'Engagement announcement photos at sunset.',
    status: 'pending',
    createdAt: now(),
  },
];

const targetKindOf = (k: BookingRequest['kind']): ConversationTarget['kind'] =>
  k === 'photographer' ? 'photographer' : k === 'collaboration' ? 'creator' : k === 'location' ? 'place' : 'studio';

/* --------------------------------- context -------------------------------- */

export type AuthResult = { ok: true } | { ok: false; error: string; exists?: 'email' | 'phone' };

type Store = State & {
  ready: boolean;
  isAdmin: boolean;
  /** Writes waiting to reach the server. */
  pendingWrites: number;
  /** Live mode: loading state of the shared listings (cached on the phone for offline use). */
  catalogStatus: { loading: boolean; error: string | null; retry: () => void };
  // auth
  /** Create an account; the 6-digit code goes by email (default), SMS or WhatsApp, as the person chooses. */
  signUp: (u: Pick<User, 'fullName' | 'email' | 'countryCode' | 'phone'>, channel?: CodeChannel) => Promise<AuthResult>;
  /** Has this account confirmed a phone number with a code (needed to claim a page)? */
  phoneVerified: () => Promise<boolean>;
  /** Confirm a phone number on a signed-in account: a code goes to it by SMS. */
  startPhoneCheck: (countryCode: string, phone: string) => Promise<AuthResult>;
  confirmPhoneCheck: (code: string) => Promise<boolean>;
  /** Where the last code went, for the code screen ("We sent a code to …"). */
  codeSentTo: () => { channel: CodeChannel; to: string } | null;
  verify: (code: string) => Promise<boolean>;
  resendCode: () => Promise<AuthResult>;
  changeEmail: (email: string) => Promise<AuthResult>;
  /** Log in with an email address, or a phone number with the code by SMS or WhatsApp. */
  logIn: (target: string | { channel: 'sms' | 'whatsapp'; countryCode: string; phone: string }) => Promise<AuthResult>;
  /** Signed in: choose a new password (Account → Password & security). */
  changePassword: (password: string) => Promise<AuthResult>;
  /** Log in with email and password (no code). */
  logInWithPassword: (email: string, password: string) => Promise<AuthResult>;
  /** Choose the password that is saved once the emailed code is confirmed (sign-up, forgot password). */
  setPendingPassword: (password: string | null) => void;
  logOut: () => void;
  setRoles: (roles: Role[]) => void;
  addRole: (role: Role) => void;
  setLanguage: (lang: 'en' | 'ar') => void;
  setShowLbp: (on: boolean) => void;
  /** $1 in LBP, approximate (app_settings.usd_lbp_rate). */
  usdLbpRate: number;
  updateUser: (patch: Partial<User>) => void;
  // discovery
  places: Place[];
  photographers: Photographer[];
  studios: Studio[];
  creators: Creator[];
  refresh: () => Promise<void>;
  isSaved: (kind: SavedKind, id: string) => boolean;
  toggleSave: (kind: SavedKind, id: string) => void;
  recordView: (kind: ProKind, id: string) => void;
  /** Analytics: page views (with where they came from), searches and screens used. Counts only. */
  track: (e: remote.TrackEvent) => void;
  pageStats: (kind: 'photographer' | 'studio' | 'creator' | 'place', id: string, days: number) => Promise<remote.PageStats>;
  adminAnalytics: (days: number) => Promise<remote.AdminAnalytics>;
  // requests & messages
  createRequest: (r: Omit<BookingRequest, 'id' | 'status' | 'createdAt' | 'direction' | 'fromName'>) => string;
  openConversation: (withName: string, withAvatar: string, context: string, isCollaboration?: boolean, target?: ConversationTarget) => string;
  sendMessage: (conversationId: string, text: string) => void;
  // pro pages
  savePhotographer: (patch: Partial<MyPhotographerProfile>) => void;
  saveStudio: (patch: Partial<MyStudioProfile>) => void;
  saveCreator: (patch: Partial<MyCreatorProfile>) => void;
  submitForReview: (kind: ProKind) => void;
  addPhoto: (kind: ProKind, uri: string) => void;
  /** Several photos at once (one state change, so none of them is lost). */
  addPhotos: (kind: ProKind, uris: string[]) => void;
  togglePublish: (kind: ProKind, photoId: string) => { ok: boolean; limitReached?: boolean };
  removePhoto: (kind: ProKind, photoId: string) => void;
  movePhoto: (kind: ProKind, photoId: string, dir: -1 | 1) => void;
  setCover: (kind: ProKind, photoId: string) => void;
  startTrial: (kind: ProKind) => Promise<AuthResult>;
  subscribe: (kind: ProKind, tier?: Tier) => void;
  /** Demo mode only: the $10 selling unlock in the free months. */
  unlockSellingDemo: (kind: ProKind) => void;
  /** After a store purchase or restore. */
  applyEntitlements: (e: Entitlements) => void;
  /** Demo helper: simulate the trial ending without subscribing. */
  expireTrial: (kind: ProKind) => void;
  // locations
  saveLocation: (place: Place) => void;
  setLocationStatus: (id: string, status: ListingStatus) => void;
  // admin
  reviewQueue: remote.ReviewItem[];
  adminStats: remote.AdminStats | null;
  loadAdmin: () => Promise<void>;
  approve: (what: 'photographer' | 'studio' | 'location', id?: string) => void;
  reject: (what: 'photographer' | 'studio' | 'location', id?: string) => void;
  toggleHiddenGem: (placeId: string) => void;
  /** Admins: best time, crowd, permit and warning on any place. */
  setPlaceInfo: (placeId: string, info: remote.PlaceInfo) => Promise<{ ok: true } | { ok: false; error: string }>;
  // Pro perks and Featured
  /** Pro: keep or leave the optional Featured spot on the home feed. */
  setFeatured: (kind: ProKind, on: boolean) => void;
  /** Mark on my portfolio photos (any plan). */
  setWatermark: (kind: ProKind, watermark: Watermark) => void;
  /** Location owner: ask to have a live place featured. */
  requestPlaceFeature: (placeId: string, note?: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  myFeatureStatus: () => Promise<remote.FeatureStatus>;
  adminFeaturedPlaces: () => Promise<remote.AdminFeatured[]>;
  adminFeaturePlace: (placeId: string, days: number) => Promise<void>;
  adminDeclineFeature: (requestId: string) => Promise<void>;
  // smarter search
  loadSearchAliases: () => Promise<remote.SearchAlias[]>;
  addSearchAlias: (alias: string, target: string) => Promise<{ ok: true } | { ok: false; error: string }>;
  deleteSearchAlias: (id: string) => Promise<void>;
  /** Server fuzzy search: ids of places matching the words (empty in demo mode, where the app matches by itself). */
  searchPlacesFuzzy: (q: string) => Promise<string[]>;
  // automatic photo checks
  photoModerationOn: () => Promise<boolean>;
  setPhotoModeration: (on: boolean) => Promise<void>;
  adminPhotoQueue: () => Promise<remote.QueuedPhoto[]>;
  adminDecidePhoto: (table: remote.PhotoTable, id: string, approve: boolean) => Promise<void>;
  // feedback
  sendFeedback: (f: remote.FeedbackInput) => Promise<{ ok: true } | { ok: false; error: string }>;
  adminFeedback: (status: 'new' | 'done' | null) => Promise<remote.AdminFeedback[]>;
  adminSetFeedbackStatus: (id: string, status: 'new' | 'done') => Promise<void>;
  // trust and safety
  report: (target: SafetyTarget, reason: remote.ReportReason, note?: string) => Promise<remote.SafetyResult>;
  block: (target: SafetyTarget, alsoHide?: string[]) => Promise<remote.SafetyResult>;
  isBlockedContent: (id: string) => boolean;
  listBlocked: () => Promise<remote.BlockedPerson[]>;
  unblock: (userId: string) => Promise<boolean>;
  deleteAccount: () => Promise<boolean>;
  // reviews
  loadReviews: (kind: remote.ReviewPageKind, id: string) => Promise<remote.Review[]>;
  canReview: (kind: remote.ReviewPageKind, id: string) => Promise<boolean>;
  saveReview: (kind: remote.ReviewPageKind, id: string, rating: number, text: string, existingId?: string) => Promise<AuthResult>;
  deleteReview: (id: string) => Promise<AuthResult>;
  replyToReview: (id: string, reply: string) => Promise<AuthResult>;
  // ID verification
  refreshVerification: () => Promise<void>;
  submitVerification: (uris: { front: string; back: string; selfie: string }) => Promise<AuthResult>;
  adminVerifications: () => Promise<remote.AdminVerification[]>;
  decideVerification: (userId: string, approve: boolean, reason?: string) => Promise<AuthResult>;
};

const Ctx = createContext<Store | null>(null);
const STORAGE_KEY = `snapspotter-state-v2-${backendEnabled ? 'live' : 'demo'}`;

/** When a trial ends without a subscription, keep the first 5 published photos; the rest become drafts. */
export function enforceBasic(p: ProPage): ProPage {
  let kept = 0;
  return {
    ...p,
    subscription: { ...p.subscription, plan: 'basic', tier: null, sellingUnlocked: false },
    photos: p.photos.map((ph) => {
      if (!ph.published) return ph;
      kept += 1;
      return kept <= BASIC_PHOTO_LIMIT ? ph : { ...ph, published: false };
    }),
  };
}

function checkTrialExpiry<T extends ProPage | null>(p: T): T {
  if (p && p.subscription.plan === 'trial' && p.subscription.trialEnd && p.subscription.trialEnd < now()) {
    return enforceBasic(p) as T;
  }
  return p;
}

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Turn a server refusal into a sentence for people. */
function refusalMessage(job: Pick<Job, 'type'>, err: unknown): string {
  const msg = errorText(err);
  if (msg.includes('PHOTO_LIMIT')) return t('store.photo_limit', { count: Number(/up to (\d+)/.exec(msg)?.[1] ?? BASIC_PHOTO_LIMIT) });
  if (msg.includes('REEL_LIMIT')) return t('plans.reel_limit', { count: Number(/up to (\d+)/.exec(msg)?.[1] ?? 0) });
  if (msg.includes('LISTING_NEEDS_CREDIT')) return t('plans.listing_needs_credit', { price: LISTING_PRICE });
  if (msg.includes('RATE_LIMIT')) return t('store.rate_limit');
  if (msg.includes('TRIAL_USED')) return t('store.trial_used');
  if (msg.includes('TRIAL_NOT_PUBLISHED')) return t('store.trial_not_published');
  if (msg.includes('admin approval') || msg.includes('Only an admin')) return t('store.needs_approval');
  return t('store.not_saved_detail', { type: job.type, message: msg });
}

const CATALOG_KEY = ['catalog'] as const;

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seedState);
  const [ready, setReady] = useState(false);
  const [pendingWrites, setPendingWrites] = useState(0);
  const [reviewQueue, setReviewQueue] = useState<remote.ReviewItem[]>([]);
  const [adminStats, setAdminStats] = useState<remote.AdminStats | null>(null);
  const hydrated = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  /** The email waiting for its code (live mode), and whether it is a new sign-up. */
  const pendingAuth = useRef<PendingAuth | null>(null);
  /** Password chosen at sign-up or on "Forgot password": saved on the account once the emailed code is confirmed. */
  const pendingPassword = useRef<string | null>(null);
  /** The phone number being confirmed from the claim screen. */
  const phoneCheck = useRef<string | null>(null);

  // The latest state is kept in stateRef at once, not on the next render: the outbox runs a job
  // (e.g. upload the photo just added) before React renders, and must see the change.
  const update = useCallback((fn: (s: State) => State) => {
    stateRef.current = fn(stateRef.current);
    setState(stateRef.current);
  }, []);
  const uidOrThrow = () => {
    const id = stateRef.current.authUid;
    if (!id) throw new Error('Not signed in');
    return id;
  };

  /* ------------------------------ loading data ----------------------------- */

  // Listings shared by everyone: cached by TanStack Query and saved on the phone, so they
  // show at once (also offline) and refresh in the background.
  const queryClient = useQueryClient();
  const catalogQuery = useQuery({
    queryKey: CATALOG_KEY,
    queryFn: () => remote.fetchCatalog(stateRef.current.authUid ?? undefined),
    enabled: backendEnabled,
  });
  const catalog = catalogQuery.data ?? null;
  const settingsQuery = useQuery({ queryKey: ['settings'], queryFn: remote.fetchSettings, enabled: backendEnabled, staleTime: 6 * 60 * 60_000 });
  const usdLbpRate = settingsQuery.data?.usdLbpRate ?? DEFAULT_USD_LBP_RATE;
  // formatPrice reads this; it changes before the screens re-render with the new state.
  priceDisplay.lbpRate = state.showLbp ? usdLbpRate : null;

  const refreshCatalog = useCallback(async () => {
    if (!backendEnabled) return;
    // Errors stay on the query (catalogStatus); the saved copy keeps showing meanwhile.
    await queryClient.refetchQueries({ queryKey: CATALOG_KEY }).catch(() => {});
  }, [queryClient]);

  const refreshMine = useCallback(async () => {
    const uid = stateRef.current.authUid;
    if (!backendEnabled || !uid) return;
    // Local changes still on their way would be overwritten by an older server copy.
    if (outbox.pending > 0) {
      await outbox.flush();
      if (outbox.pending > 0) return;
    }
    const writesBefore = outbox.enqueued;
    try {
      const mine = await remote.fetchMine(uid);
      // A change made while we were loading (e.g. photos just picked from the gallery) is newer
      // than this server copy: keep it, and let the next reload pick everything up.
      if (outbox.enqueued !== writesBefore || outbox.pending > 0) return;
      update((x) => ({
        ...x,
        user: mine.user,
        serverAdmin: mine.isAdmin,
        photographer: mine.photographer,
        studio: mine.studio,
        creator: mine.creator,
        myLocations: mine.myLocations,
        saved: mine.saved,
        // Requests to my own pages use the same local ids as the rest of the app.
        requests: mine.requests.map((r) =>
          r.direction !== 'received'
            ? r
            : {
                ...r,
                targetId:
                  r.targetId === remote.pageId('photographer', uid)
                    ? MY_PHOTOGRAPHER_ID
                    : r.targetId === remote.pageId('studio', uid)
                      ? MY_STUDIO_ID
                      : r.targetId === remote.pageId('creator', uid)
                        ? MY_CREATOR_ID
                        : r.targetId,
              },
        ),
        conversations: mine.conversations,
        billingIssue: mine.billingIssue,
      }));
    } catch {
      // Offline: keep the saved copy.
    }
  }, [update]);

  const refresh = useCallback(async () => {
    await Promise.all([refreshCatalog(), refreshMine()]);
  }, [refreshCatalog, refreshMine]);

  /* ------------------------------ persistence ------------------------------ */

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const s: State = { ...seedState(), ...JSON.parse(raw) };
          // Older versions stored place photos as plain addresses.
          s.myLocations = s.myLocations.map((l) => ({ ...l, images: l.images.map((i) => (typeof i === 'string' ? { url: i } : i)) }));
          s.photographer = checkTrialExpiry(s.photographer);
          s.studio = checkTrialExpiry(s.studio);
          setState(s);
          stateRef.current = s;
        }
      })
      .catch(() => {})
      .finally(async () => {
        if (supabase) {
          const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
          const uid = data.session?.user.id ?? null;
          if (uid !== stateRef.current.authUid) {
            // Signed out elsewhere, or the saved state belongs to someone else.
            const s = { ...blankState(), authUid: uid };
            setState(s);
            stateRef.current = s;
          }
        }
        hydrated.current = true;
        setReady(true);
        void refresh();
      });
  }, [refresh]);

  useEffect(() => {
    if (hydrated.current) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  // Search uses the names admins added as well as the built-in list.
  useEffect(() => setExtraAliases(state.searchAliases ?? []), [state.searchAliases]);

  /* --------------------------- sync queue handlers -------------------------- */

  useEffect(() => {
    if (!backendEnabled) return;
    const s = () => stateRef.current;
    outbox.register(
      {
        profile: (patch: Partial<User>) => remote.updateProfile(uidOrThrow(), patch),
        'photographer.save': async () => {
          const p = s().photographer;
          if (p) await remote.upsertPhotographer(uidOrThrow(), p, !!s().studio?.linkPhotographer);
        },
        'studio.save': async () => {
          const st = s().studio;
          if (st) await remote.upsertStudio(uidOrThrow(), st);
        },
        'creator.save': async () => {
          const c = s().creator;
          if (c) await remote.upsertCreator(uidOrThrow(), s().user?.fullName ?? '', c);
        },
        'page.status': ({ kind, status }) => remote.setPageStatus(uidOrThrow(), kind, status),
        'photo.save': async ({ kind, photoId }: { kind: ProKind; photoId: string }) => {
          const page = s()[kind];
          const index = page?.photos.findIndex((p) => p.id === photoId) ?? -1;
          if (!page || index < 0) return; // removed before it was uploaded
          const { url, path } = await remote.savePortfolioPhoto(uidOrThrow(), kind, page.photos[index], index);
          // Point the local copy at the uploaded file.
          update((x) => {
            const cur = x[kind];
            if (!cur) return x;
            const next = { ...cur, photos: cur.photos.map((p) => (p.id === photoId ? { ...p, uri: url, storagePath: path ?? undefined } : p)) };
            return { ...x, [kind]: next };
          });
        },
        'photo.publish': ({ photoId, published }) => remote.updatePortfolioPhoto(photoId, { published }),
        'photo.order': ({ kind }: { kind: ProKind }) => remote.reorderPortfolio(s()[kind]?.photos.map((p) => p.id) ?? []),
        'photo.delete': ({ photoId, storagePath }) => remote.deletePortfolioPhoto(photoId, storagePath),
        'photo.cover': ({ kind, photoId }) => remote.setCover(uidOrThrow(), kind, photoId),
        'place.save': async ({ id }: { id: string }) => {
          const place = s().myLocations.find((l) => l.id === id);
          if (!place) return;
          const images = await remote.upsertPlace(uidOrThrow(), place);
          update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, images } : l)) }));
        },
        'place.status': ({ id, status }) => remote.setPlaceStatus(id, status),
        saved: ({ kind, id, saved }) => remote.setSaved(uidOrThrow(), kind, id, saved),
        'conversation.create': (c: remote.NewConversation) => remote.createConversation(c),
        message: ({ id, conversationId, text }) => remote.sendMessage(id, conversationId, text),
        'request.create': (r: BookingRequest) => remote.createRequest(r),
        'request.update': ({ kind, id, patch }) => remote.updateRequest(kind, id, patch),
      },
      () => backendEnabled && !!stateRef.current.authUid,
    );
    outbox.onRefused = (job, err) => {
      Alert.alert(t('store.not_saved'), refusalMessage(job, err));
      void refreshMine(); // put back what the server actually has
    };
    const unsub = outbox.subscribe(setPendingWrites);
    const appState = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        outbox.retryNow();
        void refresh();
      }
    });
    // Back online: send queued messages and inquiries first, then reload.
    const stopNet = onReconnect(() => {
      outbox.retryNow();
      void refresh();
    });
    return () => {
      unsub();
      appState.remove();
      stopNet();
    };
  }, [update, refresh, refreshMine]);

  // Photos still only on this phone with no upload waiting (a job lost by an older version):
  // send them again once the saved state is loaded.
  useEffect(() => {
    if (!ready || !backendEnabled || !stateRef.current.authUid) return;
    void outbox.whenLoaded().then(() => {
      (['photographer', 'studio'] as const).forEach((kind) =>
        stateRef.current[kind]?.photos
          .filter((p) => isLocalUri(p.uri) && !outbox.has((j) => j.type === 'photo.save' && j.payload?.photoId === p.id))
          .forEach((p) => outbox.enqueue('photo.save', { kind, photoId: p.id })),
      );
    });
  }, [ready]);

  /* ------------------------- in-app subscriptions -------------------------- */

  /**
   * Store purchases decide the plan. Active → trial or paid; ended → Basic, keeping the
   * first 5 published photos (the server does the same when RevenueCat reports expiry).
   */
  const applyEntitlements = useCallback(
    (e: Entitlements) => {
      update((x) => {
        const next = { ...x, billingIssue: { photographer: e.photographer.billingIssue, studio: e.studio.billingIssue } };
        for (const kind of ['photographer', 'studio'] as const) {
          const page = x[kind];
          if (!page) continue;
          const ent = e[kind];
          let p: ProPage = page;
          if (ent.active) {
            p = {
              ...page,
              subscription: ent.trial
                ? { plan: 'trial', trialUsed: true, trialStart: page.subscription.trialStart ?? now(), trialEnd: ent.expiresAt ?? page.subscription.trialEnd }
                : { ...page.subscription, plan: 'paid' },
            };
          }
          // Not active in the store: the server decides (free months, a plan an admin switched
          // on, or Basic). The refresh below brings its answer.
          (next as Record<ProKind, ProPage | null>)[kind] = p;
        }
        return next;
      });
      // The webhook updates the server a few seconds after the store; fetch the result.
      setTimeout(() => void refreshMine(), 4000);
      setTimeout(() => void refreshMine(), 15000);
    },
    [update, refreshMine],
  );

  useEffect(() => {
    if (!ready || !purchasesEnabled) return;
    let unsub = () => {};
    let cancelled = false;
    initPurchases(state.authUid)
      .then(() => {
        if (!cancelled) unsub = onEntitlements(applyEntitlements);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      unsub();
    };
  }, [ready, state.authUid, applyEntitlements]);

  /* ------------------------------- realtime -------------------------------- */

  useEffect(() => {
    const uid = state.authUid;
    if (!supabase || !uid) return;
    const channel = supabase
      .channel(`inbox-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
        const m = payload.new as { id: string; conversation_id: string; sender_id: string; text: string; created_at: string };
        const known = stateRef.current.conversations.some((c) => c.id === m.conversation_id);
        if (!known) return void refreshMine();
        update((x) => ({
          ...x,
          conversations: x.conversations.map((c) =>
            c.id !== m.conversation_id || c.messages.some((msg) => msg.id === m.id)
              ? c
              : { ...c, messages: [...c.messages, { id: m.id, fromMe: m.sender_id === uid, text: m.text, at: new Date(m.created_at).getTime() }] },
          ),
        }));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_requests' }, () => void refreshMine())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'collaboration_requests' }, () => void refreshMine())
      .subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [state.authUid, update, refreshMine]);

  /* ------------------------------ push notifications ------------------------------ */

  const signedInUid = state.user?.verified ? state.authUid : null;
  useEffect(() => {
    // Admins see why a phone could not register for notifications (owner, 16 Dec 2026: no notifications arrived).
    if (signedInUid) registerForPush().catch(async (e) => {
      if (!state.serverAdmin) return;
      // A short loss of internet is not a push problem: it tries again on the next start.
      if (/network|fetch failed|offline/i.test(String(e?.message ?? e))) return;
      // Once per app build, so the admin is not asked again on every start.
      const key = `push-check-${Application.nativeBuildVersion ?? '?'}`;
      if (await AsyncStorage.getItem(key)) return;
      await AsyncStorage.setItem(key, '1');
      Alert.alert(t('push.channel'), `build ${Application.nativeBuildVersion ?? '?'} · ${String(e?.message ?? e)}`);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedInUid, state.serverAdmin]);

  /* --------------------------------- auth ---------------------------------- */

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        outbox.clear();
        update(() => blankState());
      }
    });
    return () => data.subscription.unsubscribe();
  }, [update]);

  const sendCode = useCallback(async (p: PendingAuth): Promise<AuthResult> => {
    pendingAuth.current = p;
    if (!supabase) return { ok: true };
    const options = { shouldCreateUser: p.signup, data: p.meta };
    // Store review account: no email is sent; the reviewer types its password in the code box.
    if (p.channel === 'email' && isReviewEmail(p.to)) return { ok: true };
    const { error } =
      p.channel === 'email' ? await supabase.auth.signInWithOtp({ email: p.to, options }) : await supabase.auth.signInWithOtp({ phone: p.to, options: { ...options, channel: p.channel } });
    if (error) {
      if (!p.signup && /signups? not allowed|not found/i.test(error.message)) return { ok: false, error: p.channel === 'email' ? t('store.no_account') : t('store.no_account_phone') };
      if (p.channel !== 'email' && /provider|sms|phone.*(disabled|not enabled)|unsupported/i.test(error.message)) return { ok: false, error: t('store.phone_codes_off') };
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  /* --------------------------------- store --------------------------------- */

  const updatePro = useCallback(
    (kind: ProKind, fn: (p: ProPage) => ProPage) =>
      update((s) => {
        const cur = kind === 'photographer' ? s.photographer : s.studio;
        if (!cur) return s;
        const next = { ...cur, ...fn(cur) };
        return kind === 'photographer' ? { ...s, photographer: next as MyPhotographerProfile } : { ...s, studio: next as MyStudioProfile };
      }),
    [update],
  );

  const store = useMemo<Store>(() => {
    const s = state;
    const isLive = backendEnabled && !!s.authUid;
    const send = (type: string, payload: unknown = {}) => {
      if (isLive) outbox.enqueue(type, payload);
    };
    const isAdmin = !!s.user && (backendEnabled ? s.serverAdmin : __DEV__);

    /* ---- listings: server (live) or sample data (demo), plus my own published pages ---- */
    const basePlaces = backendEnabled ? catalog?.places ?? [] : PLACES;
    const places = [...basePlaces, ...s.myLocations.filter((l) => l.status === 'live')]
      .map((p) => (p.id in s.hiddenGemOverrides ? { ...p, hiddenGem: s.hiddenGemOverrides[p.id] } : p))
      .map((p) => (p.id in s.placeFeatured ? { ...p, featuredUntil: s.placeFeatured[p.id] || undefined } : p))
      .map((p) => {
        const o = s.placeInfoOverrides[p.id];
        // All fields, also the empty ones (saved state drops them), so a cleared field stays cleared.
        return o
          ? { ...p, bestTime: o.bestTime, crowd: o.crowd, permitNote: o.permitNote, warning: o.warning, bestTimeAr: o.bestTimeAr, permitNoteAr: o.permitNoteAr, warningAr: o.warningAr }
          : p;
      });

    const cover = (p: ProPage) => {
      const pub = p.photos.filter((x) => x.published);
      const c = pub.find((x) => x.id === p.coverId);
      return c ? [c, ...pub.filter((x) => x !== c)] : pub;
    };

    const photographers = [...(backendEnabled ? catalog?.photographers ?? [] : PHOTOGRAPHERS)];
    if (s.photographer?.status === 'published') {
      const p = s.photographer;
      photographers.unshift({
        id: MY_PHOTOGRAPHER_ID,
        name: p.displayName,
        avatar: p.avatar ?? cover(p)[0]?.uri ?? '',
        bio: p.bio,
        regions: p.regions,
        specialties: p.specialties,
        category: p.category ?? 'photography',
        videoLinks: p.videoLinks ?? [],
        portfolio: cover(p).map((x) => x.uri),
        startingPrice: p.startingPrice ? Number(p.startingPrice) : null,
        packages: p.packages,
        studioId: s.studio?.status === 'published' && s.studio.linkPhotographer ? MY_STUDIO_ID : undefined,
        coords: REGION_CENTERS[p.regions[0] ?? 'Beirut'],
        whatsapp: p.whatsapp,
        instagram: p.instagram,
        verified: s.verification.status === 'verified',
        pro: p.subscription.plan !== 'basic',
        premium: p.subscription.plan === 'paid' && (p.subscription.tier === 'premium' || p.subscription.tier === 'house'),
        featured: p.featured ?? true,
        watermark: p.watermark ?? 'off',
        slug: p.slug,
      });
    }

    const studios = [...(backendEnabled ? catalog?.studios ?? [] : STUDIOS)];
    if (s.studio?.status === 'published' && s.studio.region) {
      const st = s.studio;
      studios.unshift({
        id: MY_STUDIO_ID,
        name: st.name,
        address: st.address,
        region: st.region!,
        images: cover(st).map((x) => x.uri),
        equipment: st.equipment.split(',').map((x) => x.trim()).filter(Boolean),
        backdrops: st.backdrops.split(',').map((x) => x.trim()).filter(Boolean),
        hours: st.hours,
        offersRental: st.offersRental,
        offersSessions: st.offersSessions,
        rentalPricePerHour: st.rentalPricePerHour ? Number(st.rentalPricePerHour) : null,
        sessionPrice: st.sessionPrice ? Number(st.sessionPrice) : null,
        specialties: st.specialties ?? [],
        photographerId: st.linkPhotographer && s.photographer?.status === 'published' ? MY_PHOTOGRAPHER_ID : undefined,
        coords: REGION_CENTERS[st.region!],
        whatsapp: st.whatsapp,
        instagram: st.instagram,
        verified: s.verification.status === 'verified',
        pro: st.subscription.plan !== 'basic',
        premium: st.subscription.plan === 'paid' && (st.subscription.tier === 'premium' || st.subscription.tier === 'house'),
        featured: st.featured ?? true,
        watermark: st.watermark ?? 'off',
        slug: st.slug,
      });
    }

    const creators = [...(backendEnabled ? catalog?.creators ?? [] : CREATORS)];
    if (s.creator?.openToCollab && s.creator.region && s.user) {
      const c = s.creator;
      creators.unshift({
        id: MY_CREATOR_ID,
        name: s.user.fullName,
        avatar: c.avatar ?? '',
        region: c.region!,
        contentTypes: c.contentTypes,
        instagram: c.instagram,
        whatsapp: c.whatsapp,
        tiktok: c.tiktok,
        instagramFollowers: c.instagramFollowers,
        tiktokFollowers: c.tiktokFollowers,
        samples: c.samples,
        bio: c.bio,
        openToCollab: true,
        verified: s.verification.status === 'verified',
        tick: (c.tickUntil ?? 0) > Date.now(),
      });
    }

    const proOf = (kind: ProKind) => (kind === 'photographer' ? s.photographer : s.studio);
    /** The id the server knows a page by (my own pages have a local alias). */
    const serverId = (_kind: ConversationTarget['kind'] | SavedKind | 'agency' | 'model', id: string) =>
      s.authUid && id === MY_PHOTOGRAPHER_ID
        ? remote.pageId('photographer', s.authUid)
        : s.authUid && id === MY_STUDIO_ID
          ? remote.pageId('studio', s.authUid)
          : s.authUid && id === MY_CREATOR_ID
            ? remote.pageId('creator', s.authUid)
            : id;

    const setUser = (patch: Partial<User>) => {
      update((x) => (x.user ? { ...x, user: { ...x.user, ...patch } } : x));
      send('profile', patch);
    };

    const newConversation = (
      withName: string,
      withAvatar: string,
      context: string,
      isCollaboration?: boolean,
      target?: ConversationTarget,
    ): Conversation => {
      const id = newId();
      send('conversation.create', {
        id,
        targetKind: target?.kind,
        targetId: target ? serverId(target.kind, target.id) : undefined,
        context,
        isCollaboration,
        creatorName: s.user?.fullName ?? '',
        creatorAvatar: s.photographer?.avatar ?? s.creator?.avatar ?? '',
        targetName: withName,
        targetAvatar: withAvatar,
      } satisfies remote.NewConversation);
      return { id, withName, withAvatar, context, isCollaboration, messages: [] };
    };

    const hiddenIds = new Set(s.blocked.flatMap((b) => b.hide));
    /** Demo mode: averages from the reviews kept on the phone. */
    const demoRating = (kind: remote.ReviewPageKind, id: string): remote.Rating | undefined => {
      const rs = s.reviews.filter((r) => r.pageKind === kind && r.pageId === id);
      return rs.length ? { average: Math.round((rs.reduce((a, r) => a + r.rating, 0) / rs.length) * 100) / 100, count: rs.length } : undefined;
    };
    const withRating = <T extends { id: string; rating?: remote.Rating }>(kind: remote.ReviewPageKind, xs: T[]) =>
      backendEnabled || !s.reviews.length ? xs : xs.map((x) => ({ ...x, rating: demoRating(kind, x.id) ?? x.rating }));
    const visible = <T extends { id: string }>(xs: T[]) => (hiddenIds.size ? xs.filter((x) => !hiddenIds.has(x.id)) : xs);

    return {
      ...s,
      conversations: visible(s.conversations),
      ready,
      isAdmin,
      pendingWrites,
      catalogStatus: {
        loading: backendEnabled && catalogQuery.isPending && catalogQuery.fetchStatus === 'fetching',
        error: catalogQuery.error && !catalog ? errorText(catalogQuery.error) : null,
        retry: () => void catalogQuery.refetch(),
      },
      places: withRating('place', visible(places)),
      photographers: withRating('photographer', visible(photographers)),
      studios: withRating('studio', visible(studios)),
      creators: withRating('creator', visible(creators)),
      refresh,
      reviewQueue,
      adminStats,

      /* ---------------------------------- auth ---------------------------------- */

      signUp: async (u, channel = 'email') => {
        const meta = { full_name: u.fullName, country_code: u.countryCode, phone: u.phone, email: u.email };
        const phone = phoneE164(u.countryCode, u.phone);
        if (channel !== 'email' && !phone) return { ok: false, error: t('auth_signup.enter_valid_phone') };
        // Owner (23 Dec 2026): an email or phone that already has an account goes to Log in.
        if (supabase) {
          const { data: exists } = await supabase.rpc('account_exists', { p_email: u.email, p_phone: phone ?? '' });
          if (exists === 'email' || exists === 'phone')
            return { ok: false, exists, error: exists === 'email' ? t('auth_signup.email_exists') : t('auth_signup.phone_exists') };
        }
        const res = await sendCode({ channel, to: channel === 'email' ? u.email : phone!, signup: true, meta });
        if (res.ok) update((x) => ({ ...x, user: { ...u, verified: false, roles: [], language: x.user?.language ?? appLanguage } }));
        return res;
      },
      verify: async (code) => {
        const token = code.trim();
        if (!supabase) {
          if (token !== DEMO_CODE) return false;
          const byPhone = pendingAuth.current?.channel === 'sms' || pendingAuth.current?.channel === 'whatsapp';
          update((x) => (x.user ? { ...x, demoPhoneVerified: x.demoPhoneVerified || byPhone, user: { ...x.user, verified: true } } : x));
          return true;
        }
        const p = pendingAuth.current ?? (s.user?.email ? { channel: 'email' as const, to: s.user.email, signup: false } : null);
        if (!p) return false;
        // SMS and WhatsApp codes are both checked as phone codes. The store review account uses a password.
        const { data, error } =
          p.channel === 'email' && isReviewEmail(p.to)
            ? await supabase.auth.signInWithPassword({ email: REVIEW_EMAIL, password: token })
            : p.channel === 'email' ? await supabase.auth.verifyOtp({ email: p.to, token, type: 'email' }) : await supabase.auth.verifyOtp({ phone: p.to, token, type: 'sms' });
        if (error || !data.user) return false;
        pendingAuth.current = null;
        const pw = pendingPassword.current;
        pendingPassword.current = null;
        if (pw) {
          const { error: pwError } = await supabase.auth.updateUser({ password: pw });
          if (pwError) console.warn('password not saved', pwError.message);
        }
        const authUid = data.user.id;
        stateRef.current = { ...stateRef.current, authUid };
        update((x) => ({ ...x, authUid }));
        await refreshMine();
        update((x) => (x.user ? { ...x, user: { ...x.user, verified: true } } : x));
        void refreshCatalog();
        return true;
      },
      resendCode: async () => {
        const p = pendingAuth.current ?? (s.user ? { channel: 'email' as const, to: s.user.email, signup: true } : null);
        if (!p) return { ok: false, error: t('store.enter_email_first') };
        return sendCode(p);
      },
      changeEmail: async (email) => {
        const p = pendingAuth.current;
        const res = await sendCode({ channel: 'email', to: email, signup: p?.signup ?? true, meta: p?.meta && { ...p.meta, email } });
        if (res.ok) update((x) => (x.user ? { ...x, user: { ...x.user, email } } : x));
        return res;
      },
      phoneVerified: async () => {
        if (!supabase) return stateRef.current.demoPhoneVerified;
        const { data } = await supabase.auth.getUser();
        return !!data.user?.phone_confirmed_at;
      },
      startPhoneCheck: async (countryCode, phone) => {
        const e164 = phoneE164(countryCode, phone);
        if (!e164) return { ok: false, error: t('auth_signup.enter_valid_phone') };
        phoneCheck.current = e164;
        if (!supabase) return { ok: true };
        const { error } = await supabase.auth.updateUser({ phone: e164 });
        if (error) return { ok: false, error: /provider|sms|unsupported/i.test(error.message) ? t('store.phone_codes_off') : error.message };
        return { ok: true };
      },
      confirmPhoneCheck: async (code) => {
        const phone = phoneCheck.current;
        if (!phone) return false;
        if (!supabase) {
          if (code.trim() !== DEMO_CODE) return false;
          update((x) => ({ ...x, demoPhoneVerified: true }));
          return true;
        }
        const { error } = await supabase.auth.verifyOtp({ phone, token: code.trim(), type: 'phone_change' });
        if (error) return false;
        phoneCheck.current = null;
        return true;
      },
      codeSentTo: () => {
        const p = pendingAuth.current;
        return p ? { channel: p.channel, to: p.to } : s.user?.email ? { channel: 'email', to: s.user.email } : null;
      },
      logIn: async (target) => {
        const byPhone = typeof target !== 'string';
        const email = byPhone ? '' : target;
        const phone = byPhone ? phoneE164(target.countryCode, target.phone) : null;
        if (byPhone && !phone) return { ok: false, error: t('auth_signup.enter_valid_phone') };
        if (!supabase) {
          // Demo mode: sign straight in (keeps this device's data if it's the same email or phone).
          pendingAuth.current = byPhone ? { channel: target.channel, to: phone!, signup: false } : { channel: 'email', to: email, signup: false };
          update((x) => {
            const same = x.user && (byPhone ? phoneE164(x.user.countryCode, x.user.phone) === phone : x.user.email.toLowerCase() === email.toLowerCase());
            if (x.user && same) return { ...x, user: { ...x.user, verified: true } };
            const fresh = byPhone
              ? { fullName: '', email: '', countryCode: target.countryCode, phone: target.phone }
              : { fullName: email.split('@')[0], email, countryCode: '+961', phone: '' };
            return { ...x, user: { ...fresh, verified: true, roles: ['explorer'], language: x.user?.language ?? appLanguage } };
          });
          return { ok: true };
        }
        const res = await sendCode(byPhone ? { channel: target.channel, to: phone!, signup: false } : { channel: 'email', to: email, signup: false });
        if (res.ok) {
          update((x) => ({
            ...x,
            user: {
              fullName: '',
              email,
              countryCode: byPhone ? target.countryCode : '+961',
              phone: byPhone ? target.phone : '',
              verified: false,
              roles: [],
              language: x.user?.language ?? appLanguage,
            },
          }));
        }
        return res;
      },
      setPendingPassword: (password) => {
        pendingPassword.current = password;
      },
      changePassword: async (password) => {
        if (!supabase) return { ok: true };
        const { error } = await supabase.auth.updateUser({ password });
        return error ? { ok: false, error: error.message } : { ok: true };
      },
      logInWithPassword: async (email, password) => {
        const to = email.trim().toLowerCase();
        if (!supabase) return { ok: false, error: t('store.enter_email_first') };
        const { data, error } = await supabase.auth.signInWithPassword({ email: to, password });
        if (error || !data.user) {
          return { ok: false, error: /invalid login credentials/i.test(error?.message ?? '') ? t('auth_login.wrong_password') : error?.message ?? t('auth_login.wrong_password') };
        }
        pendingAuth.current = null;
        const authUid = data.user.id;
        stateRef.current = { ...stateRef.current, authUid };
        update((x) => ({ ...x, authUid }));
        await refreshMine();
        update((x) => ({
          ...x,
          user: x.user
            ? { ...x.user, verified: true }
            : { fullName: '', email: to, countryCode: '+961', phone: '', verified: true, roles: [], language: appLanguage },
        }));
        void refreshCatalog();
        return { ok: true };
      },
      logOut: () => {
        if (supabase) {
          outbox.clear();
          void unregisterPush().finally(() => supabase!.auth.signOut());
          update(() => blankState());
        } else {
          update((x) => ({ ...x, user: x.user ? { ...x.user, verified: false } : null }));
        }
      },
      setRoles: (roles) => setUser({ roles }),
      addRole: (role) => {
        if (s.user && !s.user.roles.includes(role)) setUser({ roles: [...s.user.roles, role] });
      },
      setLanguage: (language) => setUser({ language }),
      setShowLbp: (on) => update((x) => ({ ...x, showLbp: on })),
      usdLbpRate,
      updateUser: (patch) => setUser(patch),

      /* -------------------------------- discovery -------------------------------- */

      isSaved: (kind, id) => s.saved.some((i) => i.kind === kind && i.id === id),
      toggleSave: (kind, id) => {
        const was = s.saved.some((i) => i.kind === kind && i.id === id);
        update((x) => ({
          ...x,
          saved: was ? x.saved.filter((i) => !(i.kind === kind && i.id === id)) : [{ kind, id }, ...x.saved],
        }));
        send('saved', { kind, id: serverId(kind, id), saved: !was });
      },
      track: (e) => {
        if (!backendEnabled) return;
        if (e.pageId && [MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, MY_CREATOR_ID].includes(e.pageId)) return;
        void remote.track(e).catch(() => {});
      },
      pageStats: async (kind, id, days) => {
        if (isLive) return remote.pageStats(kind, serverId(kind, id), days);
        // Demo only: a sample total so the screen has something to show (places and creator pages keep no view count here).
        const own = kind === 'photographer' || kind === 'studio' ? proOf(kind) : null;
        return demoPageStats(own?.views || 80, days, s.reviews.filter((r) => r.pageId === id), own?.subscription.plan === 'basic');
      },
      adminAnalytics: async (days) => {
        if (isLive) return remote.adminAnalytics(days);
        return demoAdminAnalytics(s);
      },
      recordView: (kind, id) => {
        if (isLive && id !== MY_PHOTOGRAPHER_ID && id !== MY_STUDIO_ID) void remote.recordView(kind, id).catch(() => {});
      },

      /* ---------------------------- requests & messages ---------------------------- */

      createRequest: (r) => {
        const id = newId();
        const isCollab = r.kind === 'collaboration';
        const conv = newConversation(r.targetName, r.targetImage, isCollab ? 'Collaboration inquiry' : `Request: ${r.serviceType}`, isCollab, {
          kind: targetKindOf(r.kind),
          id: r.targetId,
        });
        // The first chat message, in the sender's language.
        const firstMsg = isCollab
          ? [t('requests_id.collab_message', { idea: tOpt(r.serviceType) }), r.notes?.trim()].filter(Boolean).join('\n')
          : [
              t('requests_id.first_message', { service: tOpt(r.serviceType), date: formatDayText(r.date), time: tOpt(r.time), hours: r.durationHours, people: r.people }),
              r.notes?.trim() ? t('requests_id.first_message_notes', { notes: r.notes.trim() }) : '',
            ]
              .filter(Boolean)
              .join('\n');
        const msgId = newId();
        const request: BookingRequest = {
          ...r,
          targetId: serverId(targetKindOf(r.kind), r.targetId),
          id,
          direction: 'sent',
          fromName: s.user?.fullName ?? 'You',
          status: 'pending',
          createdAt: now(),
          conversationId: conv.id,
        };
        update((x) => ({
          ...x,
          requests: [request, ...x.requests],
          conversations: [{ ...conv, messages: [{ id: msgId, fromMe: true, text: firstMsg, at: now() }] }, ...x.conversations],
        }));
        send('request.create', request);
        send('message', { id: msgId, conversationId: conv.id, text: firstMsg });
        return id;
      },
      openConversation: (withName, withAvatar, context, isCollaboration, target) => {
        const existing = s.conversations.find((c) => c.withName === withName && c.context === context);
        if (existing) return existing.id;
        const conv = newConversation(withName, withAvatar, context, isCollaboration, target);
        update((x) => ({ ...x, conversations: [conv, ...x.conversations] }));
        return conv.id;
      },
      sendMessage: (conversationId, text) => {
        const id = newId();
        update((x) => ({
          ...x,
          conversations: x.conversations.map((c) =>
            c.id === conversationId ? { ...c, messages: [...c.messages, { id, fromMe: true, text, at: now() }] } : c,
          ),
        }));
        send('message', { id, conversationId, text });
      },

      /* -------------------------------- pro pages -------------------------------- */

      savePhotographer: (patch) => {
        update((x) => ({
          ...x,
          photographer: {
            ...emptyPro(),
            displayName: x.user?.fullName ?? '',
            bio: '',
            regions: [],
            specialties: [],
            startingPrice: '',
            packages: [],
            ...x.photographer,
            ...patch,
          },
        }));
        send('photographer.save');
      },
      saveStudio: (patch) => {
        update((x) => ({
          ...x,
          studio: {
            ...emptyPro(),
            name: '',
            address: '',
            region: null,
            equipment: '',
            backdrops: '',
            hours: '',
            offersRental: true,
            offersSessions: false,
            rentalPricePerHour: '',
            sessionPrice: '',
            linkPhotographer: false,
            ...x.studio,
            ...patch,
          },
        }));
        send('studio.save');
      },
      saveCreator: (patch) => {
        update((x) => ({
          ...x,
          creator: { region: null, contentTypes: [], instagram: '', tiktok: '', bio: '', samples: [], openToCollab: true, ...x.creator, ...patch },
        }));
        send('creator.save');
      },
      submitForReview: (kind) => {
        updatePro(kind, (p) => ({ ...p, status: isLive ? 'published' : 'under_review' })); // owner, 30 Dec 2026: pages open right away
        send(`${kind}.save`);
        send('page.status', { kind, status: 'under_review' });
      },

      addPhoto: (kind, uri) => {
        const p = proOf(kind);
        if (!p) return;
        const photo: PortfolioPhoto = { id: newId(), uri, published: publishedCount(p) < photoLimit(p, kind) };
        updatePro(kind, (q) => ({ ...q, photos: [...q.photos, photo], coverId: q.coverId ?? photo.id }));
        send('photo.save', { kind, photoId: photo.id });
        if (!p.coverId) send('photo.cover', { kind, photoId: photo.id });
      },
      addPhotos: (kind, uris) => {
        const p = proOf(kind);
        if (!p || !uris.length) return;
        let free = photoLimit(p, kind) - publishedCount(p);
        const photos: PortfolioPhoto[] = uris.map((uri) => ({ id: newId(), uri, published: free-- > 0 }));
        updatePro(kind, (q) => ({ ...q, photos: [...q.photos, ...photos], coverId: q.coverId ?? photos[0].id }));
        photos.forEach((ph) => send('photo.save', { kind, photoId: ph.id }));
        if (!p.coverId) send('photo.cover', { kind, photoId: photos[0].id });
      },
      togglePublish: (kind, photoId) => {
        const p = proOf(kind);
        if (!p) return { ok: false };
        const photo = p.photos.find((x) => x.id === photoId);
        if (!photo) return { ok: false };
        if (!photo.published && publishedCount(p) >= photoLimit(p, kind)) return { ok: false, limitReached: true };
        updatePro(kind, (q) => ({ ...q, photos: q.photos.map((x) => (x.id === photoId ? { ...x, published: !x.published } : x)) }));
        send('photo.publish', { photoId, published: !photo.published });
        return { ok: true };
      },
      removePhoto: (kind, photoId) => {
        const photo = proOf(kind)?.photos.find((x) => x.id === photoId);
        updatePro(kind, (p) => ({
          ...p,
          photos: p.photos.filter((x) => x.id !== photoId),
          coverId: p.coverId === photoId ? p.photos.find((x) => x.id !== photoId)?.id : p.coverId,
        }));
        send('photo.delete', { photoId, storagePath: photo?.storagePath });
      },
      movePhoto: (kind, photoId, dir) => {
        updatePro(kind, (p) => {
          const i = p.photos.findIndex((x) => x.id === photoId);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= p.photos.length) return p;
          const photos = [...p.photos];
          [photos[i], photos[j]] = [photos[j], photos[i]];
          return { ...p, photos };
        });
        send('photo.order', { kind });
      },
      setCover: (kind, photoId) => {
        updatePro(kind, (p) => ({ ...p, coverId: photoId }));
        send('photo.cover', { kind, photoId });
      },
      startTrial: async (kind) => {
        const p = proOf(kind);
        if (!p) return { ok: false, error: t('store.create_page_first') };
        // The free months are automatic now: this only confirms them.
        if (p.subscription.plan === 'trial') return { ok: true };
        if (p.subscription.trialUsed) return { ok: false, error: t('store.trial_used') };
        if (isLive) {
          // The server checks the rules again; this needs a connection.
          try {
            await remote.startTrial(uidOrThrow(), kind);
          } catch (e) {
            return { ok: false, error: refusalMessage({ type: 'trial' }, e) };
          }
        }
        updatePro(kind, (q) => ({
          ...q,
          subscription: { plan: 'trial', trialUsed: true, trialStart: now(), trialEnd: now() + TRIAL_DAYS * 86400000 },
          inquiriesDuringTrial: 0,
        }));
        return { ok: true };
      },
      applyEntitlements,
      // Demo mode only: live plans come from the store (webhook) or an admin.
      subscribe: (kind, tier = 'starter') => updatePro(kind, (p) => ({ ...p, subscription: { ...p.subscription, plan: 'paid', tier } })),
      unlockSellingDemo: (kind) => updatePro(kind, (p) => ({ ...p, subscription: { ...p.subscription, sellingUnlocked: true } })),
      expireTrial: (kind) => updatePro(kind, (p) => enforceBasic(p)),

      /* -------------------------------- locations -------------------------------- */

      saveLocation: (place) => {
        update((x) => ({
          ...x,
          myLocations: x.myLocations.some((l) => l.id === place.id)
            ? x.myLocations.map((l) => (l.id === place.id ? place : l))
            : [place, ...x.myLocations],
        }));
        send('place.save', { id: place.id });
      },
      setLocationStatus: (id, status) => {
        update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status } : l)) }));
        send('place.status', { id, status });
      },

      /* ---------------------------------- admin ---------------------------------- */

      loadAdmin: async () => {
        if (!isLive) {
          const queue: remote.ReviewItem[] = [];
          if (s.photographer?.status === 'under_review')
            queue.push({ kind: 'photographer', id: MY_PHOTOGRAPHER_ID, name: s.photographer.displayName, subtitle: s.photographer.regions.join(' · ') });
          if (s.studio?.status === 'under_review') queue.push({ kind: 'studio', id: MY_STUDIO_ID, name: s.studio.name, subtitle: s.studio.region ?? '' });
          s.myLocations
            .filter((l) => l.status === 'under_review')
            .forEach((l) => queue.push({ kind: 'location', id: l.id, name: l.name, image: placeThumb(l.images[0]), subtitle: `${l.region} · ${l.type}` }));
          setReviewQueue(queue);
          setAdminStats({
            users: 1,
            places: places.length,
            photographers: photographers.length,
            studios: studios.length,
            requests: s.requests.length,
            trials: [s.photographer, s.studio].filter((p) => p?.subscription.plan === 'trial').length,
            paid: [s.photographer, s.studio].filter((p) => p?.subscription.plan === 'paid').length,
          });
          return;
        }
        const [queue, stats] = await Promise.all([remote.fetchReviewQueue(), remote.adminStats()]);
        setReviewQueue(queue);
        setAdminStats(stats);
      },
      approve: (what, id) => {
        setReviewQueue((q) => q.filter((x) => !(x.kind === what && (!id || x.id === id))));
        if (isLive && id) {
          void remote
            .adminReview(what, id, true)
            .then(refresh)
            .catch((e) => Alert.alert(t('store.not_approved'), errorText(e)));
          return;
        }
        if (what === 'location' && id) {
          update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status: 'live' } : l)) }));
          return;
        }
        const kind = what as ProKind;
        const name = kind === 'photographer' ? s.photographer?.displayName : s.studio?.name;
        update((x) => ({
          ...x,
          requests: [...demoInquiries(kind, name ?? ''), ...x.requests],
          // Demo only: one sample review so the owner can try replying.
          reviews: [
            {
              id: newId(),
              pageKind: kind,
              pageId: kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID,
              authorName: 'Nour (demo)',
              mine: false,
              rating: 5,
              text: t('reviews.demo_text'),
              reply: null,
              replyAt: null,
              createdAt: now(),
              updatedAt: now(),
            },
            ...x.reviews,
          ],
        }));
        updatePro(kind, (p) => ({
          ...p,
          status: 'published',
          views: p.views + 37,
          inquiriesDuringTrial: p.subscription.plan === 'trial' ? p.inquiriesDuringTrial + 1 : p.inquiriesDuringTrial,
        }));
      },
      reject: (what, id) => {
        setReviewQueue((q) => q.filter((x) => !(x.kind === what && (!id || x.id === id))));
        if (isLive && id) {
          void remote
            .adminReview(what, id, false)
            .then(refresh)
            .catch((e) => Alert.alert(t('store.not_rejected'), errorText(e)));
          return;
        }
        if (what === 'location' && id) {
          update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status: 'draft' } : l)) }));
          return;
        }
        updatePro(what as ProKind, (p) => ({ ...p, status: 'draft' }));
      },

      /* ----------------------------- trust and safety ----------------------------- */

      report: async (target, reason, note) => {
        if (!s.user?.verified) return { ok: false, error: 'SIGN_IN_REQUIRED' };
        if (!isLive) return { ok: true };
        return remote.report(target.kind, serverId(target.kind as ConversationTarget['kind'], target.id), reason, note);
      },
      block: async (target, alsoHide = []) => {
        if (!s.user?.verified) return { ok: false, error: 'SIGN_IN_REQUIRED' };
        if ([MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, MY_CREATOR_ID].includes(target.id) || s.myLocations.some((l) => l.id === target.id))
          return { ok: false, error: 'SELF' };
        if (isLive) {
          const res = await remote.blockOwner(target.kind, target.id);
          if (!res.ok) return res;
        }
        const entry: BlockedEntry = {
          userId: isLive ? '' : `demo:${target.kind}:${target.id}`,
          name: target.name,
          blockedAt: now(),
          hide: [target.id, ...alsoHide],
        };
        update((x) => ({ ...x, blocked: [...x.blocked, entry] }));
        if (isLive) {
          // The server now hides their pages; refresh, and learn their user id for "Unblock".
          void refreshCatalog();
          void remote
            .myBlocks()
            .then((list) => {
              const known = new Set(stateRef.current.blocked.map((b) => b.userId));
              const fresh = list.filter((b) => !known.has(b.userId)).sort((a, b) => b.blockedAt - a.blockedAt)[0];
              if (fresh)
                update((x) => ({ ...x, blocked: x.blocked.map((b) => (b === entry || (b.userId === '' && b.blockedAt === entry.blockedAt) ? { ...b, userId: fresh.userId } : b)) }));
            })
            .catch(() => {});
        }
        return { ok: true };
      },
      isBlockedContent: (id) => hiddenIds.has(id),
      listBlocked: async () => {
        const local = s.blocked.map((b) => ({ userId: b.userId, name: b.name, blockedAt: b.blockedAt }));
        if (!isLive) return local;
        try {
          return await remote.myBlocks();
        } catch {
          return local.filter((b) => b.userId);
        }
      },
      unblock: async (userId) => {
        if (isLive) {
          try {
            await remote.unblock(userId);
          } catch {
            return false;
          }
          void refreshCatalog();
        }
        update((x) => ({ ...x, blocked: x.blocked.filter((b) => b.userId !== userId) }));
        return true;
      },
      loadReviews: async (kind, id) => {
        if (isLive) return remote.fetchReviews(kind, serverId(kind, id), s.authUid ?? undefined);
        return s.reviews.filter((r) => r.pageKind === kind && r.pageId === id).sort((a, b) => b.createdAt - a.createdAt);
      },
      canReview: async (kind, id) => {
        if (!s.user?.verified) return false;
        const own = [MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, MY_CREATOR_ID].includes(id) || s.myLocations.some((l) => l.id === id);
        if (own) return false;
        if (isLive) return remote.canReview(kind, serverId(kind, id)).catch(() => false);
        return true;
      },
      saveReview: async (kind, id, rating, text, existingId) => {
        if (rating < 1 || rating > 5) return { ok: false, error: t('reviews.pick_stars') };
        if (isLive) {
          try {
            await remote.saveReview(kind, serverId(kind, id), rating, text.trim(), existingId);
          } catch (e) {
            const msg = errorText(e);
            return { ok: false, error: msg.includes('REVIEW_NOT_ALLOWED') ? t('reviews.not_allowed') : refusalMessage({ type: 'review' }, e) };
          }
          void refreshCatalog();
          return { ok: true };
        }
        const at = now();
        update((x) => {
          const existing = x.reviews.find((r) => r.mine && r.pageKind === kind && r.pageId === id);
          const review: remote.Review = existing
            ? { ...existing, rating, text: text.trim(), updatedAt: at }
            : { id: newId(), pageKind: kind, pageId: id, authorName: x.user?.fullName ?? '', mine: true, rating, text: text.trim(), reply: null, replyAt: null, createdAt: at, updatedAt: at };
          return { ...x, reviews: [review, ...x.reviews.filter((r) => r.id !== review.id)] };
        });
        return { ok: true };
      },
      deleteReview: async (id) => {
        if (isLive) {
          try {
            await remote.deleteReview(id);
          } catch (e) {
            return { ok: false, error: errorText(e) };
          }
          void refreshCatalog();
        }
        update((x) => ({ ...x, reviews: x.reviews.filter((r) => r.id !== id) }));
        return { ok: true };
      },
      replyToReview: async (id, reply) => {
        if (!reply.trim()) return { ok: false, error: t('reviews.reply_empty') };
        if (isLive) {
          try {
            await remote.replyToReview(id, reply.trim());
          } catch (e) {
            return { ok: false, error: errorText(e).includes('REPLY_EXISTS') ? t('reviews.reply_exists') : errorText(e) };
          }
          return { ok: true };
        }
        const target = s.reviews.find((r) => r.id === id);
        if (target?.reply) return { ok: false, error: t('reviews.reply_exists') };
        update((x) => ({ ...x, reviews: x.reviews.map((r) => (r.id === id ? { ...r, reply: reply.trim(), replyAt: now() } : r)) }));
        return { ok: true };
      },
      refreshVerification: async () => {
        if (!isLive) return;
        try {
          const v = await remote.myVerification(uidOrThrow());
          update((x) => ({ ...x, verification: v }));
        } catch {
          // keep the last known status (offline)
        }
      },
      submitVerification: async (uris) => {
        if (!s.user?.verified) return { ok: false, error: t('safety.error_sign_in_required') };
        if (isLive) {
          try {
            await remote.submitVerification(uidOrThrow(), uris);
          } catch (e) {
            return { ok: false, error: refusalMessage({ type: 'verification' }, e) };
          }
        }
        update((x) => ({
          ...x,
          verification: { status: 'pending', reason: null, submittedAt: now(), decidedAt: null, demoFiles: isLive ? undefined : uris },
        }));
        return { ok: true };
      },
      adminVerifications: async () => {
        if (isLive) return remote.adminVerifications('pending');
        const v = s.verification;
        if (v.status !== 'pending' || !s.user) return [];
        return [
          {
            userId: 'me',
            name: s.user.fullName,
            email: s.user.email,
            roles: s.user.roles,
            pages: [s.photographer?.displayName, s.studio?.name].filter((x): x is string => !!x),
            status: 'pending',
            files: v.demoFiles ?? { front: null, back: null, selfie: null },
            reason: null,
            submittedAt: v.submittedAt,
          },
        ];
      },
      decideVerification: async (userId, approve, reason) => {
        if (!approve && !reason?.trim()) return { ok: false, error: t('admin_ids.reason_needed') };
        if (isLive) {
          try {
            await remote.adminDecideVerification(userId, approve, reason?.trim());
          } catch (e) {
            return { ok: false, error: errorText(e) };
          }
          return { ok: true };
        }
        update((x) => ({
          ...x,
          verification: { status: approve ? 'verified' : 'rejected', reason: approve ? null : reason!.trim(), submittedAt: x.verification.submittedAt, decidedAt: now() },
        }));
        return { ok: true };
      },
      deleteAccount: async () => {
        if (isLive) {
          try {
            await remote.deleteAccount();
          } catch {
            return false;
          }
          outbox.clear();
          void unregisterPush().finally(() => supabase?.auth.signOut());
        }
        update(() => blankState());
        return true;
      },
      setFeatured: (kind, on) => {
        updatePro(kind, (p) => ({ ...p, featured: on }));
        if (isLive) {
          const id = serverId(kind, kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID);
          void remote.setPageFeatured(kind, id, on).catch((e) => Alert.alert(t('store.not_saved'), errorText(e)));
        }
      },
      setWatermark: (kind, watermark) => {
        updatePro(kind, (p) => ({ ...p, watermark }));
        if (isLive) {
          const id = serverId(kind, kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID);
          void remote.setPageWatermark(kind, id, watermark).catch((e) => Alert.alert(t('store.not_saved'), errorText(e)));
        }
      },
      requestPlaceFeature: async (placeId, note) => {
        if (isLive) {
          try {
            await remote.requestPlaceFeature(placeId, note);
          } catch (e) {
            return { ok: false, error: errorText(e) };
          }
          return { ok: true };
        }
        update((x) =>
          x.featureRequests.some((r) => r.placeId === placeId && r.status === 'open')
            ? x
            : { ...x, featureRequests: [{ placeId, note, status: 'open', createdAt: Date.now() }, ...x.featureRequests] },
        );
        return { ok: true };
      },
      myFeatureStatus: async () =>
        isLive
          ? remote.myFeatureStatus(s.myLocations.map((l) => l.id))
          : { requests: s.featureRequests, featured: Object.fromEntries(Object.entries(s.placeFeatured).filter(([, until]) => until > Date.now())) },
      adminFeaturedPlaces: async () => {
        if (isLive) return remote.adminFeaturedPlaces();
        const ids = new Set([...s.featureRequests.filter((r) => r.status === 'open').map((r) => r.placeId), ...Object.keys(s.placeFeatured).filter((k) => s.placeFeatured[k] > Date.now())]);
        return [...ids].map((pid) => {
          const p = places.find((x) => x.id === pid);
          const r = s.featureRequests.find((x) => x.placeId === pid && x.status === 'open');
          return {
            placeId: pid,
            name: p?.name ?? pid,
            region: p?.region ?? '',
            ownerName: s.user?.fullName ?? null,
            requestId: r ? `demo-${pid}` : null,
            note: r?.note ?? null,
            requestedAt: r?.createdAt ?? null,
            featuredUntil: s.placeFeatured[pid] > Date.now() ? s.placeFeatured[pid] : null,
          };
        });
      },
      adminFeaturePlace: async (placeId, days) => {
        if (isLive) {
          await remote.adminFeaturePlace(placeId, days);
          await refreshCatalog();
          return;
        }
        update((x) => ({
          ...x,
          placeFeatured: { ...x.placeFeatured, [placeId]: days > 0 ? Date.now() + days * 86_400_000 : 0 },
          featureRequests: days > 0 ? x.featureRequests.map((r) => (r.placeId === placeId && r.status === 'open' ? { ...r, status: 'done' } : r)) : x.featureRequests,
        }));
      },
      adminDeclineFeature: async (requestId) => {
        if (isLive) return remote.adminDeclineFeature(requestId);
        update((x) => ({ ...x, featureRequests: x.featureRequests.map((r) => (`demo-${r.placeId}` === requestId && r.status === 'open' ? { ...r, status: 'declined' } : r)) }));
      },
      loadSearchAliases: async () => {
        if (!isLive) return s.searchAliases;
        const list = await remote.searchAliases();
        update((x) => ({ ...x, searchAliases: list }));
        return list;
      },
      addSearchAlias: async (alias, target) => {
        if (!isAdmin) return { ok: false, error: t('admin.admins_only') };
        const a = alias.trim();
        const to = normalize(target);
        const norm = normalize(a);
        if (!norm || !to) return { ok: false, error: t('admin_aliases.fill_both') };
        if (norm === to) return { ok: false, error: t('admin_aliases.same') };
        if (s.searchAliases.some((x) => normalize(x.alias) === norm) || BUILT_IN_ALIASES.some((x) => normalize(x.alias) === norm))
          return { ok: false, error: t('admin_aliases.exists') };
        try {
          const row = isLive ? await remote.addSearchAlias(a, norm, to) : { id: `demo-${Date.now()}`, alias: a, target: to };
          update((x) => ({ ...x, searchAliases: [...x.searchAliases, row] }));
          return { ok: true };
        } catch (e) {
          return { ok: false, error: /duplicate|unique/i.test(errorText(e)) ? t('admin_aliases.exists') : errorText(e) };
        }
      },
      deleteSearchAlias: async (id) => {
        if (isLive) await remote.deleteSearchAlias(id);
        update((x) => ({ ...x, searchAliases: x.searchAliases.filter((a) => a.id !== id) }));
      },
      photoModerationOn: async () => (isLive ? remote.photoModerationOn() : stateRef.current.demoPhotoModeration),
      setPhotoModeration: async (on) => {
        if (!isAdmin) return;
        if (isLive) await remote.setPhotoModeration(on);
        else update((x) => ({ ...x, demoPhotoModeration: on }));
      },
      // Demo mode has no server check, so nothing waits.
      adminPhotoQueue: async () => (isLive ? remote.adminPhotoQueue() : []),
      adminDecidePhoto: async (table, id, approve) => {
        if (isLive) await remote.adminDecidePhoto(table, id, approve);
      },
      sendFeedback: async (f) => {
        const message = f.message.trim();
        if (message.length < 3) return { ok: false, error: t('feedback.too_short') };
        if (!s.user) return { ok: false, error: t('feedback.sign_in') };
        if (isLive) {
          try {
            await remote.sendFeedback({ ...f, message });
          } catch (e) {
            const text = errorText(e);
            return { ok: false, error: /FEEDBACK_LIMIT/.test(text) ? t('feedback.limit') : text };
          }
          return { ok: true };
        }
        const row: remote.AdminFeedback = { ...f, message, id: `demo-${Date.now()}`, status: 'new', createdAt: Date.now(), name: s.user.fullName, email: s.user.email };
        update((x) => ({ ...x, demoFeedback: [row, ...(x.demoFeedback ?? [])] }));
        return { ok: true };
      },
      adminFeedback: async (status) => {
        if (isLive) return remote.adminFeedback(status);
        return (stateRef.current.demoFeedback ?? []).filter((f) => !status || f.status === status);
      },
      adminSetFeedbackStatus: async (id, status) => {
        if (isLive) return remote.adminSetFeedbackStatus(id, status);
        update((x) => ({ ...x, demoFeedback: x.demoFeedback.map((f) => (f.id === id ? { ...f, status } : f)) }));
      },
      searchPlacesFuzzy: async (q) => {
        if (!isLive || normalize(q).length < 3) return [];
        return remote.searchPlaces(searchTerms(q));
      },
      setPlaceInfo: async (placeId, info) => {
        if (!isAdmin) return { ok: false, error: t('admin.admins_only') };
        if (isLive) {
          try {
            await remote.adminSetPlaceInfo(placeId, info);
          } catch (e) {
            return { ok: false, error: errorText(e) };
          }
        }
        update((x) => ({ ...x, placeInfoOverrides: { ...x.placeInfoOverrides, [placeId]: info } }));
        if (isLive)
          void refreshCatalog().then(() =>
            update((x) => {
              const { [placeId]: _drop, ...rest } = x.placeInfoOverrides;
              return { ...x, placeInfoOverrides: rest };
            }),
          );
        return { ok: true };
      },
      toggleHiddenGem: (placeId) => {
        const current = places.find((p) => p.id === placeId)?.hiddenGem ?? false;
        update((x) => ({ ...x, hiddenGemOverrides: { ...x.hiddenGemOverrides, [placeId]: !current } }));
        if (isLive) {
          void remote
            .adminSetHiddenGem(placeId, !current)
            .then(async () => {
              await refreshCatalog();
              update((x) => {
                const { [placeId]: _drop, ...rest } = x.hiddenGemOverrides;
                return { ...x, hiddenGemOverrides: rest };
              });
            })
            .catch((e) => Alert.alert(t('store.not_saved'), errorText(e)));
        }
      },
    };
  }, [state, catalog, catalogQuery, usdLbpRate, ready, pendingWrites, reviewQueue, adminStats, update, updatePro, refresh, refreshCatalog, refreshMine, sendCode, applyEntitlements]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
