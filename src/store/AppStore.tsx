import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CREATORS, PHOTOGRAPHERS, PLACES, REGION_CENTERS, STUDIOS } from '../data/mock';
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
} from '../types';

/* ----------------------------- business rules ----------------------------- */

export const BASIC_PHOTO_LIMIT = 5;
export const PAID_PHOTO_LIMIT = 60;
export const TRIAL_DAYS = 60; // 2-month free trial
export const PRICE_PHOTOGRAPHER = 15; // USD / month
export const PRICE_STUDIO = 25; // USD / month
/** Emails that see the Admin Dashboard. Development builds always see it. */
export const ADMIN_EMAILS = ['admin@snapspotter.app'];
/** Demo verification code until the email backend is connected. */
export const DEMO_CODE = '123456';

export const MY_PHOTOGRAPHER_ID = 'me-photographer';
export const MY_STUDIO_ID = 'me-studio';
export const MY_CREATOR_ID = 'me-creator';

export const photoLimit = (p: ProPage) => (p.subscription.plan === 'basic' ? BASIC_PHOTO_LIMIT : PAID_PHOTO_LIMIT);
export const publishedCount = (p: ProPage) => p.photos.filter((x) => x.published).length;

export type ProKind = 'photographer' | 'studio';

/* --------------------------------- state ---------------------------------- */

type State = {
  user: User | null;
  saved: SavedItem[];
  requests: BookingRequest[];
  conversations: Conversation[];
  photographer: MyPhotographerProfile | null;
  studio: MyStudioProfile | null;
  creator: MyCreatorProfile | null;
  myLocations: Place[];
  /** Admin overrides */
  hiddenGemOverrides: Record<string, boolean>;
};

const emptyPro = (): ProPage => ({
  status: 'draft',
  photos: [],
  subscription: { plan: 'basic', trialUsed: false },
  views: 0,
  inquiriesDuringTrial: 0,
});

const uid = () => Math.random().toString(36).slice(2, 10);
const now = () => Date.now();

const seedState = (): State => {
  const convId = 'conv-seed';
  return {
    user: null,
    saved: [],
    conversations: [
      {
        id: convId,
        withName: 'Gaviotta Studios',
        withAvatar: STUDIOS[0].images[0],
        context: 'Request: Studio rental',
        messages: [
          { id: uid(), fromMe: true, text: 'Hi! Is the white cyclorama free next Saturday morning?', at: now() - 86400000 },
          { id: uid(), fromMe: false, text: 'Yes it is. I sent you an offer for 3 hours.', at: now() - 80000000 },
        ],
      },
    ],
    requests: [
      {
        id: 'req-seed',
        kind: 'studio_rental',
        targetId: 's1',
        targetName: 'Gaviotta Studios',
        targetImage: STUDIOS[0].images[0],
        direction: 'sent',
        fromName: 'You',
        serviceType: 'Studio rental',
        date: 'Sat 12 Dec',
        time: '10:00',
        durationHours: 3,
        people: 3,
        status: 'offer_received',
        offer: { price: 110, date: 'Sat 12 Dec, 10:00', includes: 'Studio, 3 lights, white cyclorama' },
        createdAt: now() - 86400000,
        conversationId: convId,
      },
    ],
    photographer: null,
    studio: null,
    creator: null,
    myLocations: [],
    hiddenGemOverrides: {},
  };
};

/** Demo inquiries a pro receives once their page is published. */
const demoInquiries = (kind: ProKind, targetName: string): BookingRequest[] => [
  {
    id: uid(),
    kind: kind === 'photographer' ? 'photographer' : 'studio_session',
    targetId: kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID,
    targetName,
    targetImage: Platform.OS === 'web' ? '/preview/av-lea.jpg' : 'https://i.pravatar.cc/300?u=snapspotter-client1',
    direction: 'received',
    fromName: 'Rita Azar',
    serviceType: kind === 'photographer' ? 'Portrait' : 'Photoshoot',
    date: 'Fri 18 Dec',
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

/* --------------------------------- context -------------------------------- */

type Store = State & {
  ready: boolean;
  isAdmin: boolean;
  // auth
  signUp: (u: Pick<User, 'fullName' | 'email' | 'countryCode' | 'phone'>) => void;
  verify: (code: string) => boolean;
  changeEmail: (email: string) => void;
  logIn: (email: string) => void;
  logOut: () => void;
  setRoles: (roles: Role[]) => void;
  addRole: (role: Role) => void;
  setLanguage: (lang: 'en' | 'ar') => void;
  updateUser: (patch: Partial<User>) => void;
  // discovery
  places: Place[];
  photographers: Photographer[];
  studios: Studio[];
  creators: Creator[];
  isSaved: (kind: SavedKind, id: string) => boolean;
  toggleSave: (kind: SavedKind, id: string) => void;
  // requests & messages
  createRequest: (r: Omit<BookingRequest, 'id' | 'status' | 'createdAt' | 'direction' | 'fromName'>) => string;
  setRequestStatus: (id: string, status: BookingRequest['status']) => void;
  sendOffer: (id: string, offer: Offer) => void;
  openConversation: (withName: string, withAvatar: string, context: string, isCollaboration?: boolean) => string;
  sendMessage: (conversationId: string, text: string) => void;
  // pro pages
  savePhotographer: (patch: Partial<MyPhotographerProfile>) => void;
  saveStudio: (patch: Partial<MyStudioProfile>) => void;
  saveCreator: (patch: Partial<MyCreatorProfile>) => void;
  submitForReview: (kind: ProKind) => void;
  addPhoto: (kind: ProKind, uri: string) => void;
  togglePublish: (kind: ProKind, photoId: string) => { ok: boolean; limitReached?: boolean };
  removePhoto: (kind: ProKind, photoId: string) => void;
  movePhoto: (kind: ProKind, photoId: string, dir: -1 | 1) => void;
  setCover: (kind: ProKind, photoId: string) => void;
  startTrial: (kind: ProKind) => void;
  subscribe: (kind: ProKind) => void;
  /** Dev helper: simulate the trial ending without subscribing. */
  expireTrial: (kind: ProKind) => void;
  // locations
  saveLocation: (place: Place) => void;
  setLocationStatus: (id: string, status: ListingStatus) => void;
  // admin
  approve: (what: 'photographer' | 'studio' | 'location', id?: string) => void;
  reject: (what: 'photographer' | 'studio' | 'location', id?: string) => void;
  toggleHiddenGem: (placeId: string) => void;
};

const Ctx = createContext<Store | null>(null);
const STORAGE_KEY = 'snapspotter-state-v1';

/** When a trial ends without a subscription, keep the first 5 published photos; the rest become drafts. */
function enforceBasic(p: ProPage): ProPage {
  let kept = 0;
  return {
    ...p,
    subscription: { ...p.subscription, plan: 'basic' },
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

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(seedState);
  const [ready, setReady] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const s: State = { ...seedState(), ...JSON.parse(raw) };
          s.photographer = checkTrialExpiry(s.photographer);
          s.studio = checkTrialExpiry(s.studio);
          setState(s);
        }
      })
      .finally(() => {
        hydrated.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (hydrated.current) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
  }, [state]);

  const update = useCallback((fn: (s: State) => State) => setState(fn), []);

  const updatePro = useCallback(
    (kind: ProKind, fn: (p: ProPage) => ProPage) =>
      update((s) => {
        const cur = kind === 'photographer' ? s.photographer : s.studio;
        if (!cur) return s;
        const next = { ...cur, ...fn(cur) };
        return kind === 'photographer'
          ? { ...s, photographer: next as MyPhotographerProfile }
          : { ...s, studio: next as MyStudioProfile };
      }),
    [update],
  );

  const store = useMemo<Store>(() => {
    const s = state;
    const isAdmin = !!s.user && (__DEV__ || ADMIN_EMAILS.includes(s.user.email.toLowerCase()));

    /* ---- derived listings: mock data + my own published pages ---- */
    const places = [...PLACES, ...s.myLocations.filter((l) => l.status === 'live')].map((p) =>
      p.id in s.hiddenGemOverrides ? { ...p, hiddenGem: s.hiddenGemOverrides[p.id] } : p,
    );

    const cover = (p: ProPage) => {
      const pub = p.photos.filter((x) => x.published);
      const c = pub.find((x) => x.id === p.coverId);
      return c ? [c, ...pub.filter((x) => x !== c)] : pub;
    };

    const photographers = [...PHOTOGRAPHERS];
    if (s.photographer?.status === 'published') {
      const p = s.photographer;
      photographers.unshift({
        id: MY_PHOTOGRAPHER_ID,
        name: p.displayName,
        avatar: p.avatar ?? cover(p)[0]?.uri ?? '',
        bio: p.bio,
        regions: p.regions,
        specialties: p.specialties,
        portfolio: cover(p).map((x) => x.uri),
        startingPrice: p.startingPrice ? Number(p.startingPrice) : null,
        packages: p.packages,
        studioId: s.studio?.status === 'published' && s.studio.linkPhotographer ? MY_STUDIO_ID : undefined,
        coords: REGION_CENTERS[p.regions[0] ?? 'Beirut'],
      });
    }

    const studios = [...STUDIOS];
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
        photographerId: st.linkPhotographer && s.photographer?.status === 'published' ? MY_PHOTOGRAPHER_ID : undefined,
        coords: REGION_CENTERS[st.region!],
      });
    }

    const creators = [...CREATORS];
    if (s.creator?.openToCollab && s.creator.region && s.user) {
      const c = s.creator;
      creators.unshift({
        id: MY_CREATOR_ID,
        name: s.user.fullName,
        avatar: c.avatar ?? '',
        region: c.region!,
        contentTypes: c.contentTypes,
        instagram: c.instagram,
        tiktok: c.tiktok,
        samples: c.samples,
        bio: c.bio,
        openToCollab: true,
      });
    }

    const proOf = (kind: ProKind) => (kind === 'photographer' ? s.photographer : s.studio);

    return {
      ...s,
      ready,
      isAdmin,
      places,
      photographers,
      studios,
      creators,

      signUp: (u) => update((x) => ({ ...x, user: { ...u, verified: false, roles: [], language: 'en' } })),
      verify: (code) => {
        if (code.trim() !== DEMO_CODE) return false;
        update((x) => (x.user ? { ...x, user: { ...x.user, verified: true } } : x));
        return true;
      },
      changeEmail: (email) => update((x) => (x.user ? { ...x, user: { ...x.user, email } } : x)),
      logIn: (email) =>
        update((x) => {
          if (x.user && x.user.email.toLowerCase() === email.toLowerCase()) {
            return { ...x, user: { ...x.user, verified: true } };
          }
          return {
            ...x,
            user: {
              fullName: email.split('@')[0],
              email,
              countryCode: '+961',
              phone: '',
              verified: true,
              roles: ['explorer'],
              language: 'en',
            },
          };
        }),
      logOut: () => update((x) => ({ ...x, user: x.user ? { ...x.user, verified: false } : null })),
      setRoles: (roles) => update((x) => (x.user ? { ...x, user: { ...x.user, roles } } : x)),
      addRole: (role) =>
        update((x) =>
          x.user && !x.user.roles.includes(role) ? { ...x, user: { ...x.user, roles: [...x.user.roles, role] } } : x,
        ),
      setLanguage: (language) => update((x) => (x.user ? { ...x, user: { ...x.user, language } } : x)),
      updateUser: (patch) => update((x) => (x.user ? { ...x, user: { ...x.user, ...patch } } : x)),

      isSaved: (kind, id) => s.saved.some((i) => i.kind === kind && i.id === id),
      toggleSave: (kind, id) =>
        update((x) => ({
          ...x,
          saved: x.saved.some((i) => i.kind === kind && i.id === id)
            ? x.saved.filter((i) => !(i.kind === kind && i.id === id))
            : [{ kind, id }, ...x.saved],
        })),

      createRequest: (r) => {
        const id = uid();
        const convId = uid();
        const isCollab = r.kind === 'collaboration';
        const firstMsg = isCollab
          ? `Collaboration invite: ${r.serviceType}. ${r.notes ?? ''}`.trim()
          : `New request: ${r.serviceType} on ${r.date} at ${r.time}, ${r.durationHours}h, ${r.people} people.${
              r.notes ? ` ${r.notes}` : ''
            }`;
        update((x) => ({
          ...x,
          requests: [
            { ...r, id, direction: 'sent', fromName: x.user?.fullName ?? 'You', status: 'pending', createdAt: now(), conversationId: convId },
            ...x.requests,
          ],
          conversations: [
            {
              id: convId,
              withName: r.targetName,
              withAvatar: r.targetImage,
              context: isCollab ? 'Collaboration inquiry' : `Request: ${r.serviceType}`,
              isCollaboration: isCollab,
              messages: [{ id: uid(), fromMe: true, text: firstMsg, at: now() }],
            },
            ...x.conversations,
          ],
        }));
        return id;
      },
      setRequestStatus: (id, status) =>
        update((x) => ({ ...x, requests: x.requests.map((r) => (r.id === id ? { ...r, status } : r)) })),
      sendOffer: (id, offer) =>
        update((x) => ({
          ...x,
          requests: x.requests.map((r) => (r.id === id ? { ...r, offer, status: 'offer_received' } : r)),
        })),
      openConversation: (withName, withAvatar, context, isCollaboration) => {
        const existing = s.conversations.find((c) => c.withName === withName && c.context === context);
        if (existing) return existing.id;
        const id = uid();
        update((x) => ({
          ...x,
          conversations: [{ id, withName, withAvatar, context, isCollaboration, messages: [] }, ...x.conversations],
        }));
        return id;
      },
      sendMessage: (conversationId, text) =>
        update((x) => ({
          ...x,
          conversations: x.conversations.map((c) =>
            c.id === conversationId ? { ...c, messages: [...c.messages, { id: uid(), fromMe: true, text, at: now() }] } : c,
          ),
        })),

      savePhotographer: (patch) =>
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
        })),
      saveStudio: (patch) =>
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
        })),
      saveCreator: (patch) =>
        update((x) => ({
          ...x,
          creator: {
            region: null,
            contentTypes: [],
            instagram: '',
            tiktok: '',
            bio: '',
            samples: [],
            openToCollab: true,
            ...x.creator,
            ...patch,
          },
        })),
      submitForReview: (kind) => updatePro(kind, (p) => ({ ...p, status: 'under_review' })),

      addPhoto: (kind, uri) =>
        updatePro(kind, (p) => {
          const photo: PortfolioPhoto = { id: uid(), uri, published: publishedCount(p) < photoLimit(p) };
          return { ...p, photos: [...p.photos, photo], coverId: p.coverId ?? photo.id };
        }),
      togglePublish: (kind, photoId) => {
        const p = proOf(kind);
        if (!p) return { ok: false };
        const photo = p.photos.find((x) => x.id === photoId);
        if (!photo) return { ok: false };
        if (!photo.published && publishedCount(p) >= photoLimit(p)) return { ok: false, limitReached: true };
        updatePro(kind, (q) => ({
          ...q,
          photos: q.photos.map((x) => (x.id === photoId ? { ...x, published: !x.published } : x)),
        }));
        return { ok: true };
      },
      removePhoto: (kind, photoId) =>
        updatePro(kind, (p) => ({
          ...p,
          photos: p.photos.filter((x) => x.id !== photoId),
          coverId: p.coverId === photoId ? p.photos.find((x) => x.id !== photoId)?.id : p.coverId,
        })),
      movePhoto: (kind, photoId, dir) =>
        updatePro(kind, (p) => {
          const i = p.photos.findIndex((x) => x.id === photoId);
          const j = i + dir;
          if (i < 0 || j < 0 || j >= p.photos.length) return p;
          const photos = [...p.photos];
          [photos[i], photos[j]] = [photos[j], photos[i]];
          return { ...p, photos };
        }),
      setCover: (kind, photoId) => updatePro(kind, (p) => ({ ...p, coverId: photoId })),
      startTrial: (kind) =>
        updatePro(kind, (p) =>
          p.subscription.trialUsed
            ? p
            : {
                ...p,
                subscription: {
                  plan: 'trial',
                  trialUsed: true,
                  trialStart: now(),
                  trialEnd: now() + TRIAL_DAYS * 86400000,
                },
                inquiriesDuringTrial: 0,
              },
        ),
      subscribe: (kind) => updatePro(kind, (p) => ({ ...p, subscription: { ...p.subscription, plan: 'paid' } })),
      expireTrial: (kind) => updatePro(kind, (p) => enforceBasic(p)),

      saveLocation: (place) =>
        update((x) => ({
          ...x,
          myLocations: x.myLocations.some((l) => l.id === place.id)
            ? x.myLocations.map((l) => (l.id === place.id ? place : l))
            : [place, ...x.myLocations],
        })),
      setLocationStatus: (id, status) =>
        update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status } : l)) })),

      approve: (what, id) => {
        if (what === 'location' && id) {
          update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status: 'live' } : l)) }));
          return;
        }
        const kind = what as ProKind;
        const name = kind === 'photographer' ? s.photographer?.displayName : s.studio?.name;
        update((x) => ({
          ...x,
          requests: [...demoInquiries(kind, name ?? ''), ...x.requests],
        }));
        updatePro(kind, (p) => ({
          ...p,
          status: 'published',
          views: p.views + 37,
          inquiriesDuringTrial: p.subscription.plan === 'trial' ? p.inquiriesDuringTrial + 1 : p.inquiriesDuringTrial,
        }));
      },
      reject: (what, id) => {
        if (what === 'location' && id) {
          update((x) => ({ ...x, myLocations: x.myLocations.map((l) => (l.id === id ? { ...l, status: 'draft' } : l)) }));
          return;
        }
        updatePro(what as ProKind, (p) => ({ ...p, status: 'draft' }));
      },
      toggleHiddenGem: (placeId) => {
        const current = places.find((p) => p.id === placeId)?.hiddenGem ?? false;
        update((x) => ({ ...x, hiddenGemOverrides: { ...x.hiddenGemOverrides, [placeId]: !current } }));
      },
    };
  }, [state, ready, update, updatePro]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside AppStoreProvider');
  return s;
}
