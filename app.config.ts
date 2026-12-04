import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Adds the values that differ per build or must stay out of git to app.json:
 * Google Maps keys and the EAS project id. Set them in .env for local builds and as
 * EAS environment variables for cloud builds (see README → EAS builds).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const iosMapsKey = process.env.GOOGLE_MAPS_IOS_API_KEY ?? '';
  const androidMapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY ?? '';
  const projectId = process.env.EAS_PROJECT_ID;
  return {
    ...(config as ExpoConfig),
    ios: { ...config.ios, config: { ...config.ios?.config, googleMapsApiKey: iosMapsKey } },
    android: { ...config.android, config: { ...config.android?.config, googleMaps: { apiKey: androidMapsKey } } },
    extra: { ...config.extra, ...(projectId ? { eas: { projectId } } : {}) },
  };
};
