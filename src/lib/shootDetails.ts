import { t } from '../i18n';
import { WEB_BASE } from './invite';
export { slugify } from './slug';

/**
 * The page's public link (PLAN.md Section 9): snapspotter.app/p/<slug> once the server gave it one,
 * else /photographer/<id> (the website forwards it). Opens the app when installed.
 */
export const profileLink = (kind: 'photographer' | 'studio', id: string, slug?: string) =>
  slug ? `${WEB_BASE}/p/${encodeURIComponent(slug)}` : `${WEB_BASE}/${kind}/${encodeURIComponent(id)}`;

export const placeLink = (p: { id: string; slug?: string }) => `${WEB_BASE}/place/${encodeURIComponent(p.slug ?? p.id)}`;

/** Text for "Share shoot details": who I'm shooting with (and their link), where and when. */
export function shootMessage(d: { kind: 'photographer' | 'studio'; id: string; slug?: string; name: string; place?: string; when?: string }): string {
  const lines = [
    t(d.kind === 'studio' ? 'share_shoot.msg_studio' : 'share_shoot.msg_photographer', { name: d.name }),
    profileLink(d.kind, d.id, d.slug),
    d.place?.trim() ? t('share_shoot.msg_place', { place: d.place.trim() }) : '',
    d.when?.trim() ? t('share_shoot.msg_when', { when: d.when.trim() }) : '',
  ];
  return lines.filter(Boolean).join('\n');
}

/** WhatsApp with the text ready; the person picks the friend there. */
export const whatsappShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
