import * as ScreenCapture from 'expo-screen-capture';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { reportScreenshot } from './market';

/**
 * Photos for sale (owner's request): Android blocks screenshots and screen recording on
 * this screen (the capture comes out black). iPhone doesn't let apps block screenshots,
 * only screen recording, so there the seller is told when someone takes one.
 */
export function useProtectedScreen(photoIds: string[]) {
  // Platform never changes while the app runs, so this hook is always called the same way.
  // Android only: on iPhone the blocking turned the whole app black and froze it (owner, 26 Dec 2026).
  if (Platform.OS === 'android') ScreenCapture.usePreventScreenCapture('sale-photos');
  const key = photoIds.join(',');
  useEffect(() => {
    if (Platform.OS === 'web' || !photoIds.length) return;
    const sub = ScreenCapture.addScreenshotListener(() => {
      photoIds.slice(0, 3).forEach((id) => void reportScreenshot(id, Platform.OS).catch(() => {}));
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
