import { Linking } from 'react-native';
import { whatsappUrl } from './contactFormat';

export * from './contactFormat';

export async function openWhatsApp(number: string, text: string) {
  await Linking.openURL(whatsappUrl(number, text));
}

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
