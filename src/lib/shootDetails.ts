import { t } from '../i18n';
import { WEB_BASE } from './invite';

/** The page's link; the public web page opens the app when it is installed (PLAN.md Section 9). */
export const profileLink = (kind: 'photographer' | 'studio', id: string) => `${WEB_BASE}/${kind}/${encodeURIComponent(id)}`;

/** Text for "Share shoot details": who I'm shooting with (and their link), where and when. */
export function shootMessage(d: { kind: 'photographer' | 'studio'; id: string; name: string; place?: string; when?: string }): string {
  const lines = [
    t(d.kind === 'studio' ? 'share_shoot.msg_studio' : 'share_shoot.msg_photographer', { name: d.name }),
    profileLink(d.kind, d.id),
    d.place?.trim() ? t('share_shoot.msg_place', { place: d.place.trim() }) : '',
    d.when?.trim() ? t('share_shoot.msg_when', { when: d.when.trim() }) : '',
  ];
  return lines.filter(Boolean).join('\n');
}

/** WhatsApp with the text ready; the person picks the friend there. */
export const whatsappShareUrl = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
