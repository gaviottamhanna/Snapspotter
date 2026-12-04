import { router } from 'expo-router';
import React from 'react';
import { Button, Empty } from '../src/components/ui';

/** Google Maps runs in the iOS and Android apps; the web preview shows a placeholder. */
export default function MapWeb() {
  return (
    <Empty
      icon="map-outline"
      title="Map is available in the mobile app"
      text="Open SnapSpotter on iPhone or Android to explore places, photographers and studios on Google Maps."
      action={<Button title="Back" variant="secondary" onPress={() => router.back()} />}
    />
  );
}
