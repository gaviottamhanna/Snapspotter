/** Settings of the website build only. The phone app keeps its own ../app.json and ../app.config.ts. */
const env = (n) => (process.env[n] ?? '').trim();
module.exports = {
  name: 'SnapSpotter',
  slug: 'snapspotter-website',
  version: '1.0.0',
  scheme: 'snapspotter',
  platforms: ['web'],
  web: { bundler: 'metro', output: 'single', favicon: '../assets/favicon.png' },
  plugins: ['expo-router'],
  extra: {
    supabaseUrl: env('EXPO_PUBLIC_SUPABASE_URL'),
    supabaseAnonKey: env('EXPO_PUBLIC_SUPABASE_ANON_KEY'),
    supportEmail: env('SUPPORT_EMAIL') || 'snapspotter.app@gmail.com',
    // Plans are bought in the phone app (Google Play / App Store), never on the website.
    subscriptionsEnabled: false,
  },
};
