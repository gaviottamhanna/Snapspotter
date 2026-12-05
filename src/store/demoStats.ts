import type { AdminAnalytics, PageStats, Review } from '../lib/remote';
import { nextDays } from '../lib/sun';
import type { User } from '../types';

/** Demo mode only: believable sample statistics so the screens can be tried without a server. */
export function demoPageStats(totalViews: number, days: number, reviews: Review[], limited = false): PageStats {
  const share = Math.min(1, days / 30);
  const views = Math.round(totalViews * share);
  const start = new Date(Date.now() - (days - 1) * 86_400_000);
  const daily = nextDays(days, start).map((day, i) => ({ day, views: Math.max(0, Math.round((views / days) * (0.6 + ((i * 7) % 9) / 10))) }));
  const avg = reviews.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : null;
  if (limited)
    // Basic pages see only their view count (like the server).
    return { views, visitors: 0, whatsapp: 0, instagram: 0, inquiries: 0, saves: 0, rating: avg, reviews: reviews.length, periodRating: null, periodReviews: 0, daily: [], sources: [], terms: [], limited };
  return {
    views,
    visitors: Math.round(views * 0.7),
    whatsapp: Math.round(views * 0.12),
    instagram: Math.round(views * 0.08),
    inquiries: Math.round(views * 0.05),
    saves: Math.round(views * 0.1),
    rating: avg,
    reviews: reviews.length,
    periodRating: avg,
    periodReviews: reviews.length,
    daily,
    sources: views
      ? [
          { source: 'search', count: Math.round(views * 0.4) },
          { source: 'photographers', count: Math.round(views * 0.3) },
          { source: 'map', count: Math.round(views * 0.2) },
          { source: 'link', count: Math.round(views * 0.1) },
        ]
      : [],
    limited: false,
    terms: views ? [{ term: 'wedding beirut', count: Math.round(views * 0.2) }, { term: 'portrait', count: Math.round(views * 0.1) }] : [],
  };
}

export function demoAdminAnalytics(s: { user: User | null; requests: unknown[] }): AdminAnalytics {
  const roles: Record<string, number> = {};
  s.user?.roles.forEach((r) => (roles[r] = 1));
  return {
    usersByRole: roles,
    users: s.user ? 1 : 0,
    signups: s.user ? [{ day: nextDays(1)[0], count: 1 }] : [],
    topPages: [],
    topSearches: [{ term: 'sunset', count: 3 }],
    topRegions: [{ region: 'Beirut', count: 4 }],
    features: { explore: 5, search: 3, map: 2 },
    whatsappTaps: 0,
    inquiries: s.requests.length,
    reportsOpen: 0,
    reports: 0,
    verificationQueue: 0,
  };
}
