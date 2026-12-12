import * as Location from 'expo-location';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Field, Muted, Row, Section } from './ui';
import { coordsFromMapsLink, isMapsLink } from '../lib/mapsLink';
import { spacing } from '../theme';
import type { Coords } from '../types';
import { t } from '../i18n';

export type MapLocationValue = { mapsUrl: string; pin: Coords | null };

/** The link is wrong: the form keeps the last saved link and asks for a fix. */
export const mapsLinkError = (v: MapLocationValue) => (v.mapsUrl.trim() && !isMapsLink(v.mapsUrl) ? t('map_location.link_invalid') : undefined);

/**
 * Owner (12 Dec 2026): photographers, studios and places show exactly where they are on Google Maps.
 * A Google Maps link (Share → Copy link) or "I am there: use my location".
 */
export function MapLocationEditor({ value, onChange, intro, atPlace }: { value: MapLocationValue; onChange: (v: MapLocationValue) => void; intro: string; atPlace: string }) {
  const [locating, setLocating] = useState(false);
  const setLink = (mapsUrl: string) => {
    const c = isMapsLink(mapsUrl) ? coordsFromMapsLink(mapsUrl.trim()) : null;
    onChange({ mapsUrl, pin: c ?? value.pin });
  };
  const useMyLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(t('location_new.location_needed'), t('map_location.allow_location'));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      onChange({ ...value, pin: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } });
    } catch {
      Alert.alert(t('location_new.location_unavailable'), t('map_location.allow_location'));
    } finally {
      setLocating(false);
    }
  };
  return (
    <Section title={t('map_location.title')}>
      <Muted style={{ marginBottom: spacing.sm }}>{intro}</Muted>
      <Field
        label={t('map_location.link')}
        value={value.mapsUrl}
        onChangeText={setLink}
        placeholder="https://maps.app.goo.gl/…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        hint={t('map_location.link_hint')}
        error={mapsLinkError(value)}
      />
      <Button
        title={locating ? t('location_new.finding_you') : value.pin ? t('location_new.update_pin_to_my_location') : atPlace}
        icon="locate-outline"
        variant="secondary"
        disabled={locating}
        onPress={() => void useMyLocation()}
      />
      {value.pin ? (
        <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
          <Muted style={{ flex: 1 }}>{t('map_location.pin_saved')}</Muted>
          <Button title={t('map_location.remove_pin')} small variant="ghost" onPress={() => onChange({ ...value, pin: null })} />
        </Row>
      ) : null}
    </Section>
  );
}
