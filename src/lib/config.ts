import Constants from 'expo-constants';

/**
 * Settings built into the app from .env (see app.config.ts and .env.example).
 * Every value is optional: a missing key turns its feature off instead of crashing.
 */
type Extra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  revenuecatIosKey?: string;
  revenuecatAndroidKey?: string;
  sentryDsn?: string;
  posthogKey?: string;
  posthogHost?: string;
  subscriptionsEnabled?: boolean;
  supportEmail?: string;
  supportWhatsapp?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  supabaseUrl: extra.supabaseUrl || process.env.EXPO_PUBLIC_SUPABASE_URL || '',
  supabaseAnonKey: extra.supabaseAnonKey || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
  revenuecatIosKey: extra.revenuecatIosKey || process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || '',
  revenuecatAndroidKey: extra.revenuecatAndroidKey || process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '',
  sentryDsn: extra.sentryDsn || '',
  posthogKey: extra.posthogKey || '',
  posthogHost: extra.posthogHost || 'https://eu.i.posthog.com',
  /**
   * Store subscriptions (RevenueCat). Off until the store products and bank details are set up
   * (PAYOUTS.md): the subscription screen is hidden; the free trial and Basic plan keep working.
   */
  /** Help screen. The database (app_settings.support) can change them without a new app version. */
  supportEmail: extra.supportEmail || 'support@snapspotter.app',
  supportWhatsapp: extra.supportWhatsapp || '',
  subscriptionsEnabled: extra.subscriptionsEnabled === true || process.env.EXPO_PUBLIC_SUBSCRIPTIONS_ENABLED === 'true',
};
