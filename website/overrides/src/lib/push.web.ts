/** Notifications stay on the phone; the website only shows the green dot. */
export async function registerForPush(): Promise<void> {}
export async function unregisterPush(): Promise<void> {}
export function handleNotificationTaps(): () => void {
  return () => {};
}
export function syncMessageBadge(_unread: number): void {}
