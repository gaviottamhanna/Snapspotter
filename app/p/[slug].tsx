import { Redirect, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Empty } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { useStore } from '../../src/store/AppStore';

/** snapspotter.app/p/<slug> opened in the app: go to that photographer's or studio's page. */
export default function PublicLink() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { photographers, studios, ready } = useStore();
  const s = (slug ?? '').toLowerCase();
  const ph = photographers.find((p) => p.slug === s);
  if (ph) return <Redirect href={`/photographer/${ph.id}`} />;
  const st = studios.find((x) => x.slug === s);
  if (st) return <Redirect href={`/studio/${st.id}`} />;
  if (!ready)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  return <Empty icon="link-outline" title={t('public_link.not_found')} text={t('public_link.not_found_text')} />;
}
