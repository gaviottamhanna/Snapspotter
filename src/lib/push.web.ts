// Push notifications are phone-only.
export async function registerForPush(): Promise<void> {}
export async function unregisterPush(): Promise<void> {}
export function handleNotificationTaps(): () => void {
  return () => {};
}
