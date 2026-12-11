import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { libraryAccess } from '../src/pickImages';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { Button, Card, Muted, Screen, formatDate } from '../src/components/ui';
import { t } from '../src/i18n';
import { useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';

type Slot = 'front' | 'back' | 'selfie';
const SLOTS: readonly Slot[] = ['front', 'back', 'selfie'];

/** Take a photo with the camera (front camera for the selfie), or choose one for the ID sides. */
async function getPhoto(slot: Slot, fromLibrary: boolean): Promise<string | null> {
  if (fromLibrary) {
    const perm = await libraryAccess();
    if (!perm.granted) {
      Alert.alert(t('photos_permission.title'), t('photos_permission.text'));
      return null;
    }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    return res.canceled ? null : res.assets[0].uri;
  }
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(t('verify_id.camera_title'), t('verify_id.camera_text'));
    return null;
  }
  const res = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.9,
    cameraType: slot === 'selfie' ? ImagePicker.CameraType.front : ImagePicker.CameraType.back,
  });
  return res.canceled ? null : res.assets[0].uri;
}

const STATUS_ICON = { not_submitted: 'id-card-outline', pending: 'time-outline', verified: 'shield-checkmark', rejected: 'alert-circle-outline' } as const;
const STATUS_COLOR = { not_submitted: colors.textMuted, pending: colors.goldText, verified: colors.primary, rejected: colors.danger };

/** Photographers and studios verify their identity: ID front, back and a selfie, seen only by admins. */
export default function VerifyId() {
  const store = useStore();
  const v = store.verification;
  const [photos, setPhotos] = useState<Partial<Record<Slot, string>>>({});
  const [sending, setSending] = useState(false);
  useEffect(() => {
    void store.refreshVerification();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = (slot: Slot) => {
    const take = async (lib: boolean) => {
      const uri = await getPhoto(slot, lib);
      if (uri) setPhotos((p) => ({ ...p, [slot]: uri }));
    };
    if (slot === 'selfie') return void take(false);
    Alert.alert(t(`verify_id.${slot}`), undefined, [
      { text: t('verify_id.take_photo'), onPress: () => void take(false) },
      { text: t('verify_id.choose_photo'), onPress: () => void take(true) },
      { text: t('safety.cancel'), style: 'cancel' },
    ]);
  };

  const send = async () => {
    if (!photos.front || !photos.back || !photos.selfie) return;
    setSending(true);
    const res = await store.submitVerification({ front: photos.front, back: photos.back, selfie: photos.selfie });
    setSending(false);
    if (!res.ok) return Alert.alert(t('verify_id.not_sent'), res.error);
    setPhotos({});
    Alert.alert(t('verify_id.sent_title'), t('verify_id.sent_text'));
  };

  const canSubmit = v.status === 'not_submitted' || v.status === 'rejected';
  const ready = SLOTS.every((s) => photos[s]);

  return (
    <Screen edges={[]}>
      <Card style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <Ionicons name={STATUS_ICON[v.status]} size={32} color={STATUS_COLOR[v.status]} />
        <View style={{ flex: 1 }}>
          <Text style={font.h3}>{t(`verify_id.status_${v.status}`)}</Text>
          <Muted>
            {v.status === 'pending' && v.submittedAt
              ? t('verify_id.pending_text', { date: formatDate(v.submittedAt) })
              : t(`verify_id.status_${v.status}_text`)}
          </Muted>
          {v.status === 'rejected' && v.reason ? (
            <Text style={[font.body, { color: colors.danger, marginTop: 4 }]}>{t('verify_id.reason', { reason: v.reason })}</Text>
          ) : null}
        </View>
      </Card>

      {canSubmit ? (
        <>
          <Text style={[font.h3, { marginTop: spacing.xl }]}>{t('verify_id.how_title')}</Text>
          <Muted style={{ marginTop: 4 }}>{t('verify_id.how_text')}</Muted>
          <View style={{ gap: spacing.md, marginTop: spacing.lg }}>
            {SLOTS.map((slot) => (
              <Pressable
                key={slot}
                accessibilityRole="button"
                onPress={() => pick(slot)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  padding: spacing.md,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: photos[slot] ? colors.primary : colors.border,
                  borderStyle: photos[slot] ? 'solid' : 'dashed',
                }}
              >
                {photos[slot] ? (
                  <Image source={{ uri: photos[slot] }} style={{ width: 72, height: 54, borderRadius: radius.sm }} />
                ) : (
                  <View style={{ width: 72, height: 54, borderRadius: radius.sm, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={slot === 'selfie' ? 'person-circle-outline' : 'card-outline'} size={28} color={colors.textMuted} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={font.label}>{t(`verify_id.${slot}`)}</Text>
                  <Muted>{t(`verify_id.${slot}_hint`)}</Muted>
                </View>
                <Ionicons name={photos[slot] ? 'checkmark-circle' : 'camera-outline'} size={22} color={photos[slot] ? colors.primary : colors.textMuted} />
              </Pressable>
            ))}
          </View>
          <Muted style={{ marginTop: spacing.lg }}>{t('verify_id.privacy')}</Muted>
          <Button title={t('verify_id.send')} icon="shield-checkmark-outline" disabled={!ready} loading={sending} style={{ marginTop: spacing.lg }} onPress={send} />
        </>
      ) : null}

      {v.status === 'verified' ? <Button title={t('verify_id.done')} variant="secondary" style={{ marginTop: spacing.xl }} onPress={() => router.back()} /> : null}
    </Screen>
  );
}
