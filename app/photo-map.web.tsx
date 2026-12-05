import { router } from 'expo-router';
import React from 'react';
import { Button, Empty } from '../src/components/ui';
import { t } from '../src/i18n';

/** Google Maps runs in the iOS and Android apps; the web preview shows a placeholder (like the main map). */
export default function PhotoMapWeb() {
  return (
    <Empty
      icon="map-outline"
      title={t('map_web.map_is_available_in_the')}
      text={t('map_web.open_snapspotter_on_iphone_or')}
      action={<Button title={t('map_web.back')} variant="secondary" onPress={() => router.back()} />}
    />
  );
}
