import ar from '../i18n/ar.json';
import en from '../i18n/en.json';
import { whatsappUrl } from './contactFormat';

/** Where invite links point. The web page opens the app when it is installed (universal link). */
export const WEB_BASE = 'https://snapspotter.app';

export const inviteLinks = (code: string) => ({
  app: `snapspotter://claim/${code}`,
  web: `${WEB_BASE}/claim/${code}`,
});

/**
 * The ready WhatsApp invite, in English then Arabic (people in Lebanon read either),
 * whatever language the admin's app is in. Texts: invite.* in src/i18n/en.json and ar.json.
 */
export function inviteMessage(code: string, kind: 'photographer' | 'studio' | 'place'): string {
  const link = inviteLinks(code).web;
  const key = kind === 'place' ? 'message_place' : 'message';
  const fill = (s: string) => s.replace('{{link}}', link);
  return `${fill(en.invite[key])}\n\n${fill(ar.invite[key])}`;
}

export const inviteWhatsAppUrl = (number: string, code: string, kind: 'photographer' | 'studio' | 'place') =>
  whatsappUrl(number, inviteMessage(code, kind));
