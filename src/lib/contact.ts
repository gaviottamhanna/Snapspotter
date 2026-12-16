import { Linking } from 'react-native';
import { t } from '../i18n';
import { whatsappUrl } from './contactFormat';

export * from './contactFormat';

/** Pre-filled first WhatsApp message, in the app language. */
export const whatsappMessage = {
  photographer: (name: string) => t('whatsapp.photographer', { name }),
  studio: (name: string) => t('whatsapp.studio', { name }),
  creator: (name: string) => t('whatsapp.creator', { name }),
  place: (name: string) => t('whatsapp.place', { name }),
};

export async function openWhatsApp(number: string, text: string) {
  await Linking.openURL(whatsappUrl(number, text));
}

/** SnapSpotter's own Instagram page (owner, 16 Dec 2026). */
export const SNAPSPOTTER_INSTAGRAM = 'snapspotter.app';

/** Opens the Instagram app on the profile, or instagram.com if the app is not installed. */
export async function openInstagram(username: string) {
  const app = `instagram://user?username=${encodeURIComponent(username)}`;
  try {
    // openURL fails when no app handles the scheme, so no canOpenURL / manifest queries are needed.
    return await Linking.openURL(app);
  } catch {
    // Instagram is not installed: open the website instead.
  }
  await Linking.openURL(`https://instagram.com/${encodeURIComponent(username)}`);
}
