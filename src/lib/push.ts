import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { t } from '../i18n';
import { backendEnabled, sb } from './supabase';

/**
 * Push notifications: new messages, new inquiries, page approved / needs changes and
 * failed payments. The server queues them (public.notifications) and the send-push
 * Edge Function delivers them through Expo, in the person's language.
 */

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;

/**
 * Ask for permission (once; the system remembers the answer) and save this phone's
 * token for the signed-in user. Quietly does nothing on simulators, in demo mode or
 * when the person says no.
 */
export async function registerForPush(): Promise<void> {
  if (!backendEnabled || !Device.isDevice) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: t('push.channel'),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;
  const id = projectId();
  if (!id) return; // no EAS project yet (see README → EAS builds)
  let token: string;
  try {
    token = (await Notifications.getExpoPushTokenAsync({ projectId: id })).data;
  } catch (e) {
    throw new Error(`push token: ${e instanceof Error ? e.message : String(e)}`);
  }
  const { error } = await sb().rpc('register_push_token', { p_token: token, p_platform: Platform.OS });
  if (error) throw new Error(`register_push_token: ${error.message}`);
}

/** On log-out, stop sending this account's notifications to this phone. */
export async function unregisterPush(): Promise<void> {
  if (!backendEnabled || !Device.isDevice || !projectId()) return;
  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId()! });
    await sb().from('push_tokens').delete().eq('token', token);
  } catch {
    // offline: the server drops the token when the next account registers it
  }
}

/** Opening a notification goes to the screen it is about. Returns an unsubscribe function. */
export function handleNotificationTaps(): () => void {
  const open = (r: Notifications.NotificationResponse | null) => {
    const url = r?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) router.push(url as never);
  };
  void Notifications.getLastNotificationResponseAsync().then(open);
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}

/**
 * Owner (23 Dec 2026): the mark on the app icon is only for unread messages. Set it from the
 * app's own count of unread conversations, and clear it once they are read.
 */
export function syncMessageBadge(unread: number): void {
  if (!Device.isDevice || Platform.OS === 'web') return;
  void Notifications.setBadgeCountAsync(unread > 0 ? unread : 0).catch(() => undefined);
}
