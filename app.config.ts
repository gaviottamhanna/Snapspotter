import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Adds everything that differs per build or must stay out of git to app.json.
 * Values come from .env (local builds) or EAS environment variables (cloud builds).
 * See .env.example and SETUP_KEYS.md. Every key is optional: without it the feature is off.
 *
 * Keys the app needs at runtime go into `extra` and are read with expo-constants
 * (src/lib/config.ts). The Supabase service role key is never read here.
 */
/** The public website; its page links open in the app (PLAN.md Section 9 "Public web pages"). */
const SITE_HOST = 'snapspotter.app';
const APP_LINK_PREFIXES = ['/p/', '/place/', '/photographer/', '/studio/', '/claim/'];

const env = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.trim()) ?? '';

/** The Expo project (expo.dev → SnapSpotter). Not a secret; EAS_PROJECT_ID overrides it. */
const EAS_PROJECT_ID = '82368bb8-7c98-47c3-a090-1e092e846a5c';

export default ({ config }: ConfigContext): ExpoConfig => {
  const iosMapsKey = env('GOOGLE_MAPS_IOS_KEY', 'GOOGLE_MAPS_IOS_API_KEY');
  const androidMapsKey = env('GOOGLE_MAPS_ANDROID_KEY', 'GOOGLE_MAPS_ANDROID_API_KEY');
  const projectId = env('EAS_PROJECT_ID') || EAS_PROJECT_ID;
  const sentryDsn = env('SENTRY_DSN');
  // Firebase config for Android push. On EAS it is a "File" environment variable named
  // GOOGLE_SERVICES_JSON (expo.dev → Environment variables), so the file never goes into git.
  const googleServicesFile = env('GOOGLE_SERVICES_JSON');
  const plugins = [...(config.plugins ?? [])];
  // Sentry's build plugin only when a DSN is set (it uploads source maps with SENTRY_AUTH_TOKEN).
  if (sentryDsn) plugins.push(['@sentry/react-native/expo', { organization: env('SENTRY_ORG'), project: env('SENTRY_PROJECT') }]);
  return {
    ...(config as ExpoConfig),
    plugins,
    // Over-the-air updates (expo-updates): small JavaScript fixes reach phones without a store
    // review (`npx eas update`). Each update only goes to builds with the same app version, so a
    // change that needs new native code must raise "version" in app.json and go through the stores.
    runtimeVersion: { policy: 'appVersion' },
    ...(projectId ? { updates: { url: `https://u.expo.dev/${projectId}`, checkAutomatically: 'ON_LOAD', fallbackToCacheTimeout: 0 } } : {}),
    ios: {
      ...config.ios,
      // snapspotter.app links open the app when it's installed (needs the website's
      // apple-app-site-association file: SETUP_KEYS.md 2f).
      associatedDomains: [`applinks:${SITE_HOST}`],
      config: { ...config.ios?.config, ...(iosMapsKey ? { googleMapsApiKey: iosMapsKey } : {}) },
    },
    android: {
      ...config.android,
      ...(googleServicesFile ? { googleServicesFile } : {}),
      intentFilters: [
        {
          action: 'VIEW',
          autoVerify: true,
          data: APP_LINK_PREFIXES.map((pathPrefix) => ({ scheme: 'https', host: SITE_HOST, pathPrefix })),
          category: ['BROWSABLE', 'DEFAULT'],
        },
      ],
      config: { ...config.android?.config, ...(androidMapsKey ? { googleMaps: { apiKey: androidMapsKey } } : {}) },
    },
    extra: {
      ...config.extra,
      ...(projectId ? { eas: { projectId } } : {}),
      supabaseUrl: env('EXPO_PUBLIC_SUPABASE_URL'),
      supabaseAnonKey: env('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
      revenuecatIosKey: env('REVENUECAT_IOS_KEY', 'EXPO_PUBLIC_REVENUECAT_IOS_KEY'),
      revenuecatAndroidKey: env('REVENUECAT_ANDROID_KEY', 'EXPO_PUBLIC_REVENUECAT_ANDROID_KEY'),
      sentryDsn,
      posthogKey: env('POSTHOG_KEY'),
      posthogHost: env('POSTHOG_HOST') || 'https://eu.i.posthog.com',
      subscriptionsEnabled: env('SUBSCRIPTIONS_ENABLED') === 'true',
      supportEmail: env('SUPPORT_EMAIL'),
      supportWhatsapp: env('SUPPORT_WHATSAPP'),
    },
  };
};
