import AsyncStorage from '@react-native-async-storage/async-storage';
import { Stack, router, useGlobalSearchParams, useSegments } from 'expo-router';
import { Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold, useFonts } from '@expo-google-fonts/cairo';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OfflineBar } from '../src/components/OfflineBar';
import { initMonitoring, withMonitoring } from '../src/lib/monitoring';
import { handleNotificationTaps } from '../src/lib/push';
import { persistOptions, queryClient } from '../src/lib/query';
import { AppStoreProvider, useStore } from '../src/store/AppStore';
import { UpdateGate } from '../src/components/UpdateGate';
import { useOtaUpdates } from '../src/lib/otaUpdate';
import { colors } from '../src/theme';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { I18nextProvider } from 'react-i18next';
import i18n, { isRTL, t } from '../src/i18n';
import { MilitaryNotice } from '../src/components/MilitaryNotice';

const PENDING_CLAIM = 'snapspotter-pending-claim';

function Gate() {
  const { ready, user } = useStore();
  useOtaUpdates();
  const segments = useSegments() as string[];
  const params = useGlobalSearchParams<{ code?: string }>();

  useEffect(() => {
    if (!ready) return;
    // The privacy policy, terms and help are readable before signing up.
    if (segments[0] === 'legal' || segments[0] === 'help') return;
    const inAuth = segments[0] === '(auth)';
    const screen = segments[1];
    // An invite link opened before signing up: remember it and open it once the account is ready.
    if (segments[0] === 'claim' && typeof params.code === 'string' && (!user || !user.verified || user.roles.length === 0)) {
      void AsyncStorage.setItem(PENDING_CLAIM, params.code);
    }
    if (!user) {
      if (!inAuth || (screen !== 'signup' && screen !== 'login' && screen !== 'forgot')) router.replace('/signup');
    } else if (!user.verified) {
      if (!inAuth || (screen !== 'verify' && screen !== 'login' && screen !== 'signup' && screen !== 'forgot')) router.replace('/verify');
    } else if (user.roles.length === 0) {
      if (screen !== 'role') router.replace('/role');
    } else if (inAuth && screen !== 'role') {
      router.replace('/explore');
      void AsyncStorage.getItem(PENDING_CLAIM).then((code) => {
        if (!code) return;
        void AsyncStorage.removeItem(PENDING_CLAIM);
        router.push(`/claim/${code}`);
      });
    }
  }, [ready, user, segments, params.code]);

  // Tapping a notification opens its screen once the app is ready to navigate.
  useEffect(() => (ready && user?.verified ? handleNotificationTaps() : undefined), [ready, user?.verified]);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.text,
        headerShadowVisible: false,
        // Owner, 30 Dec 2026 (iPhone): a see-through header let pages start under it, so the top of
        // every screen (admin numbers, a photographer's name) was hidden. A solid header fixes all screens.
        headerStyle: { backgroundColor: colors.background },
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="map" options={{ headerShown: false }} />
      <Stack.Screen name="photo-map" options={{ headerShown: false }} />
      <Stack.Screen name="search" options={{ title: t('_layout.search') }} />
      <Stack.Screen name="place/[id]" options={{ headerTransparent: true, title: '' }} />
      <Stack.Screen name="photographer/[id]" options={{ title: '' }} />
      <Stack.Screen name="studio/[id]" options={{ headerTransparent: true, title: '' }} />
      <Stack.Screen name="creator/[id]" options={{ title: '' }} />
      <Stack.Screen name="request/new" options={{ title: t('_layout.request'), presentation: 'modal' }} />
      <Stack.Screen name="request/sent" options={{ headerShown: false, presentation: 'modal' }} />
      <Stack.Screen name="requests/index" options={{ title: t('_layout.my_requests') }} />
      <Stack.Screen name="requests/[id]" options={{ title: t('_layout.request') }} />
      <Stack.Screen name="messages/index" options={{ title: t('_layout.messages') }} />
      <Stack.Screen name="messages/[id]" options={{ title: '' }} />
      <Stack.Screen name="pro/photographer" options={{ title: t('_layout.photographer_profile') }} />
      <Stack.Screen name="pro/studio" options={{ title: t('_layout.studio_profile') }} />
      <Stack.Screen name="pro/creator" options={{ title: t('_layout.creator_profile') }} />
      <Stack.Screen name="pro/portfolio" options={{ title: t('_layout.manage_portfolio') }} />
      <Stack.Screen name="pro/subscription" options={{ title: t('_layout.subscription') }} />
      <Stack.Screen name="pro/dashboard" options={{ title: t('_layout.professional_dashboard') }} />
      <Stack.Screen name="pro/creators" options={{ title: t('_layout.find_creators') }} />
      <Stack.Screen name="location/new" options={{ title: t('_layout.list_a_location') }} />
      <Stack.Screen name="location/mine" options={{ title: t('_layout.my_locations') }} />
      <Stack.Screen name="admin" options={{ title: t('_layout.admin_dashboard') }} />
      <Stack.Screen name="admin-pages" options={{ title: t('_layout.pages_invites') }} />
      <Stack.Screen name="admin-reports" options={{ title: t('_layout.admin_reports') }} />
      <Stack.Screen name="admin-verifications" options={{ title: t('_layout.admin_ids') }} />
      <Stack.Screen name="admin-page-new" options={{ title: t('_layout.new_page') }} />
      <Stack.Screen name="claim/[code]" options={{ title: t('_layout.claim') }} />
      <Stack.Screen name="help" options={{ title: t('_layout.help') }} />
      <Stack.Screen name="verify-id" options={{ title: t('_layout.verify_id') }} />
      <Stack.Screen name="category/[key]" options={{ title: '' }} />
      <Stack.Screen name="categories" options={{ title: t('categories.title') }} />
      <Stack.Screen name="place-info" options={{ title: t('_layout.place_info') }} />
      <Stack.Screen name="admin-gems" options={{ title: t('admin_gems.menu') }} />
      <Stack.Screen name="admin-gem-place" options={{ title: t('admin_gems.make_place') }} />
      <Stack.Screen name="gems/index" options={{ title: t('gems.title') }} />
      <Stack.Screen name="gems/new" options={{ title: t('gems.send') }} />
      <Stack.Screen name="story/view" options={{ headerShown: false, animation: 'fade', presentation: 'fullScreenModal' }} />
      <Stack.Screen name="story/new" options={{ title: t('pro_stories.your_story') }} />
      <Stack.Screen name="guide/index" options={{ title: t('guide.title') }} />
      <Stack.Screen name="guide/[id]" options={{ title: t('guide.title') }} />
      <Stack.Screen name="admin-guide" options={{ title: t('admin_guide.title') }} />
      <Stack.Screen name="admin-plans" options={{ title: t('admin_plans.menu') }} />
      <Stack.Screen name="admin-featured" options={{ title: t('_layout.admin_featured') }} />
      <Stack.Screen name="p/[slug]" options={{ title: t('_layout.p_slug') }} />
      <Stack.Screen name="feedback" options={{ title: t('_layout.feedback') }} />
      <Stack.Screen name="admin-feedback" options={{ title: t('_layout.admin_feedback') }} />
      <Stack.Screen name="admin-photos" options={{ title: t('_layout.admin_photos') }} />
      <Stack.Screen name="admin-places" options={{ title: t('admin_places.title') }} />
      <Stack.Screen name="admin-place-edit" options={{ title: t('admin_places.edit_title') }} />
      <Stack.Screen name="admin-aliases" options={{ title: t('_layout.admin_aliases') }} />
      <Stack.Screen name="admin-stats" options={{ title: t('_layout.admin_stats') }} />
      <Stack.Screen name="invite" options={{ title: t('invite_friend.title') }} />
      <Stack.Screen name="place/add-photo" options={{ title: t('place_photos.title') }} />
      <Stack.Screen name="admin-frames" options={{ title: t('frames.admin_title') }} />
      <Stack.Screen name="admin-agencies" options={{ title: t('agency.admin_title') }} />
      <Stack.Screen name="agency/[id]" options={{ title: '' }} />
      <Stack.Screen name="pro/agency" options={{ title: t('agency.my_page') }} />
      <Stack.Screen name="pro/agency-plans" options={{ title: t('plans_all.agency_plans') }} />
      <Stack.Screen name="admin-models" options={{ title: t('model.admin_title') }} />
      <Stack.Screen name="model/[id]" options={{ title: '' }} />
      <Stack.Screen name="gem/[id]" options={{ title: '' }} />
      <Stack.Screen name="pro/model" options={{ title: t('model.my_page') }} />
      <Stack.Screen name="admin-place-photos" options={{ title: t('admin_place_photos.title') }} />
      <Stack.Screen name="pro/mini-sessions" options={{ title: t('mini.title') }} />
      <Stack.Screen name="admin-users" options={{ title: t('admin_users.title') }} />
      <Stack.Screen name="pro/stats" options={{ title: t('_layout.pro_stats') }} />
      <Stack.Screen name="blocked" options={{ title: t('_layout.blocked_people') }} />
      <Stack.Screen name="delete-account" options={{ title: t('_layout.delete_account') }} />
      <Stack.Screen name="security" options={{ title: t('security.title') }} />
      <Stack.Screen name="legal/privacy" options={{ title: t('legal.privacy') }} />
      <Stack.Screen name="legal/terms" options={{ title: t('legal.terms') }} />
      <Stack.Screen name="jobs/index" options={{ title: t('_layout.jobs') }} />
      <Stack.Screen name="jobs/new" options={{ title: t('_layout.jobs_new') }} />
      <Stack.Screen name="sales/index" options={{ title: t('_layout.sales') }} />
      <Stack.Screen name="sales/[id]" options={{ title: t('_layout.sale') }} />
      <Stack.Screen name="saved" options={{ title: t('tabs_saved.saved') }} />
      <Stack.Screen name="pro/sales" options={{ title: t('_layout.pro_sales') }} />
      <Stack.Screen name="gear/index" options={{ title: t('_layout.gear') }} />
      <Stack.Screen name="gear/[id]" options={{ title: t('_layout.gear_item') }} />
      <Stack.Screen name="gear/new" options={{ title: t('_layout.gear_new') }} />
    </Stack>
  );
}

initMonitoring();

export default withMonitoring(RootLayout);

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, Cairo_800ExtraBold });
  // Only Arabic uses Cairo, so English never waits for it. A font that fails to load falls back to the system font.
  if (isRTL && !fontsLoaded && !fontError) return null;
  return (
    <I18nextProvider i18n={i18n}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SafeAreaProvider>
          <AppStoreProvider>
            <StatusBar style="dark" />
            <OfflineBar />
            <UpdateGate>
              <Gate />
            </UpdateGate>
            <MilitaryNotice />
          </AppStoreProvider>
        </SafeAreaProvider>
      </PersistQueryClientProvider>
    </I18nextProvider>
  );
}
