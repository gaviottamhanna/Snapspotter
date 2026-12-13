import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Empty, Field, Muted, Row, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { placeName } from '../../src/lib/localized';
import { placePhotoErrorKey, submitPlacePhoto } from '../../src/lib/placePhotos';
import { libraryAccess } from '../../src/pickImages';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

/** Owner (13 Dec 2026): anyone adds a photo of a place; an admin accepts it and it shows with their name. */
export default function AddPlacePhoto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const place = store.places.find((p) => p.id === id);
  const [photo, setPhoto] = useState<string | null>(null);
  const [credit, setCredit] = useState(store.user?.fullName ?? '');
  const [note, setNote] = useState('');
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!place) return <Screen><Empty icon="image-outline" title={t('place_id.place_not_found')} /></Screen>;
  if (!store.authUid) {
    return (
      <Screen>
        <Empty icon="camera-outline" title={t('place_photos.title')} text={t('place_photos.sign_in')} />
        <Button title={t('place_photos.sign_in_button')} onPress={() => router.push('/login')} />
      </Screen>
    );
  }

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await libraryAccess();
    if (!perm.granted) return Alert.alert(t('place_photos.permission'));
    const opts = { mediaTypes: ['images'] as ImagePicker.MediaType[], quality: 0.9 };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const ok = !!photo && own && credit.trim().length >= 2;
  const send = async () => {
    if (!ok) return;
    setBusy(true);
    try {
      await submitPlacePhoto(store.authUid!, place.id, photo!, credit, note);
      Alert.alert(t('place_photos.sent_title'), t('place_photos.sent_text'));
      router.back();
    } catch (e) {
      Alert.alert(t(placePhotoErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Text style={font.h2}>{t('place_photos.title')}</Text>
      <Muted style={{ marginBottom: spacing.lg }}>{t('place_photos.intro', { place: placeName(place) })}</Muted>

      <Pressable onPress={() => pick(false)} accessibilityRole="button" accessibilityLabel={t('place_photos.choose')}
        style={{ height: 260, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm }}>
        {photo ? <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : (
          <View style={{ alignItems: 'center', gap: spacing.sm }}>
            <Ionicons name="images-outline" size={36} color={colors.primary} />
            <Text style={[font.label, { color: colors.primary }]}>{t('place_photos.choose')}</Text>
          </View>
        )}
      </Pressable>
      <Button title={t('place_photos.take')} icon="camera-outline" variant="ghost" onPress={() => pick(true)} />

      <Field label={t('place_photos.credit')} hint={t('place_photos.credit_hint')} value={credit} onChangeText={setCredit} maxLength={60} />
      <Field label={t('place_photos.note')} placeholder={t('place_photos.note_ph')} value={note} onChangeText={setNote} maxLength={300} multiline />

      <Row style={{ gap: spacing.sm, marginBottom: spacing.lg, alignItems: 'center' }}>
        <Switch value={own} onValueChange={setOwn} />
        <Text style={[font.body, { flex: 1 }]}>{t('place_photos.rights')}</Text>
      </Row>
      <Button title={t('place_photos.send')} icon="send" onPress={send} loading={busy} disabled={!ok || busy} />
    </Screen>
  );
}
