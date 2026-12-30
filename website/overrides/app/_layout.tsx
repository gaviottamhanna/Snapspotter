/** The website's frame: top menu, page widths, and pages visitors can read without an account. */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold, useFonts } from '@expo-google-fonts/cairo';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { Stack, router, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { I18nextProvider } from 'react-i18next';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MilitaryNotice } from '@/components/MilitaryNotice';
import { OfflineBar } from '@/components/OfflineBar';
import i18n, { isRTL } from '@/i18n';
import { placeName } from '@/lib/localized';
import { persistOptions, queryClient } from '@/lib/query';
import { AppStoreProvider, useStore } from '@/store/AppStore';
import { colors } from '@/theme';
import { screens } from '../../generated/screens';
import { Dialogs } from '../../lib/dialogs';
import { SiteHeader } from '../../lib/SiteHeader';
import { isPublicPath, pageWidth, rememberPage, takePage, useWide } from '../../lib/layout';

const PENDING_CLAIM = 'snapspotter-pending-claim'; // same key as the app

function Gate() {
  const { ready, user } = useStore();
  const segments = useSegments() as string[];
  const path = usePathname();
  const params = useGlobalSearchParams<{ code?: string }>();
  const wide = useWide();
  usePageTitle(path);
  const main = usePageIn(path);
  useEnterKey(path);

  useEffect(() => {
    if (!ready) return;
    const inAuth = segments[0] === '(auth)';
    const screen = segments[1];
    if (segments[0] === 'claim' && typeof params.code === 'string' && (!user || !user.verified || user.roles.length === 0)) {
      void AsyncStorage.setItem(PENDING_CLAIM, params.code);
    }
    if (!user || !user.verified) {
      if (inAuth) {
        // The code screen needs an account waiting for its code; choosing roles needs a confirmed one.
        if (screen === 'role' || (screen === 'verify' && !user)) router.replace('/login');
        return;
      }
      if (isPublicPath(path)) return;
      rememberPage(location.pathname + location.search);
      router.replace('/login');
    } else if (user.roles.length === 0) {
      if (screen !== 'role') router.replace('/role');
    } else if (inAuth && screen !== 'role') {
      void AsyncStorage.getItem(PENDING_CLAIM).then((code) => {
        if (code) void AsyncStorage.removeItem(PENDING_CLAIM);
        router.replace((code ? `/claim/${code}` : takePage() ?? '/explore') as never);
      });
    }
  }, [ready, user, segments, path, params.code]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const full = path === '/map' || path === '/photo-map' || path.startsWith('/story/view');
  const max = wide ? pageWidth(path) : undefined;
  return (
    <>
      {full && !wide ? null : <SiteHeader over={path === '/'} />}
      <View ref={main} role="main" style={{ flex: 1, width: '100%', maxWidth: max, alignSelf: 'center' }}>
        <Stack
          screenOptions={{
            headerTintColor: colors.text,
            headerShadowVisible: false,
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: colors.background },
            animation: 'none',
          }}
        >
          {screens}
        </Stack>
      </View>
    </>
  );
}

/** On a computer, Enter in the log-in and sign-up forms presses the main (green) button. */
function useEnterKey(path: string) {
  useEffect(() => {
    if (!/^\/(login|signup|verify|forgot)$/.test(path)) return;
    const press = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.isComposing || !(e.target instanceof HTMLInputElement)) return;
      const probe = document.createElement('i');
      probe.style.color = colors.primary;
      document.body.append(probe);
      const green = getComputedStyle(probe).color;
      probe.remove();
      const button = [...document.querySelectorAll<HTMLElement>('main [role=button], main button')].filter(
        (b) => b.offsetParent && b.getAttribute('aria-disabled') !== 'true' && getComputedStyle(b).backgroundColor === green,
      );
      button.at(-1)?.click();
    };
    document.addEventListener('keydown', press, true); // first: text fields keep the key to themselves
    return () => document.removeEventListener('keydown', press, true);
  }, [path]);
}

/** Each new page rises gently into place (the map and the home page have their own entrance). */
function usePageIn(path: string) {
  const main = useRef<React.ComponentRef<typeof View>>(null);
  const first = useRef(true);
  useEffect(() => {
    const el = main.current as unknown as HTMLElement | null;
    if (first.current || !el || path === '/' || path === '/map' || path === '/photo-map') {
      first.current = false;
      return;
    }
    el.classList.remove('page-in');
    void el.offsetWidth; // starts the animation again
    el.classList.add('page-in');
    const done = () => el.classList.remove('page-in');
    el.addEventListener('animationend', done, { once: true });
    return () => el.removeEventListener('animationend', done);
  }, [path]);
  return main;
}

/** The browser tab shows the name of the place or page. */
function usePageTitle(path: string) {
  const { places, photographers, studios } = useStore();
  useEffect(() => {
    const [kind, id] = path.split('/').filter(Boolean).map(decodeURIComponent);
    const place = kind === 'place' ? places.find((p) => p.id === id || p.slug === id) : undefined;
    const name = place
      ? placeName(place)
      : kind === 'photographer' ? photographers.find((p) => p.id === id)?.name : kind === 'studio' ? studios.find((s) => s.id === id)?.name : undefined;
    // After the screen has set its own title.
    const timer = setTimeout(() => {
      const own = document.title.replace(/ · SnapSpotter$/, '');
      const plain = /^[a-z()/[\]-]*$/.test(own) || own === 'SnapSpotter'; // empty, or only a file name
      document.title = name ? `${name} · SnapSpotter` : plain ? 'SnapSpotter' : `${own} · SnapSpotter`;
    }, 80);
    return () => clearTimeout(timer);
  }, [path, places, photographers, studios]);
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold });
  if (isRTL && !fontsLoaded && !fontError) return null;
  return (
    <I18nextProvider i18n={i18n}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <OfflineBar />
            <Gate />
            <Notice />
            <Dialogs />
          </AppStoreProvider>
        </SafeAreaProvider>
      </PersistQueryClientProvider>
    </I18nextProvider>
  );
}

/** The safety notice comes when someone starts looking at places, not on top of the home page. */
function Notice() {
  const path = usePathname();
  return /^\/(explore|map|place|category)/.test(path) ? <MilitaryNotice /> : null;
}
