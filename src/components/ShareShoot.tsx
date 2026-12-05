import React, { useState } from 'react';
import { Linking, Modal, Pressable, Share, Text, View } from 'react-native';
import { t } from '../i18n';
import { placeName } from '../lib/localized';
import { shootMessage, whatsappShareUrl } from '../lib/shootDetails';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { Button, Field, Muted, PickerSheet } from './ui';

/**
 * "Share shoot details" on a photographer's or studio's page: sends their name, page link,
 * the place and the time to a friend on WhatsApp or through the share sheet, for safety.
 */
export function ShareShoot({ kind, id, slug, name, defaultPlace }: { kind: 'photographer' | 'studio'; id: string; slug?: string; name: string; defaultPlace?: string }) {
  const { places } = useStore();
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(defaultPlace ?? '');
  const [when, setWhen] = useState('');
  const [picker, setPicker] = useState(false);
  const names = [...new Set(places.map((p) => placeName(p)))].sort((a, b) => a.localeCompare(b));
  const text = () => shootMessage({ kind, id, slug, name, place, when });

  return (
    <>
      <Button small variant="ghost" icon="shield-checkmark-outline" title={t('share_shoot.button')} onPress={() => setOpen(true)} />
      <Modal transparent animationType="slide" visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: '#0006' }} onPress={() => setOpen(false)} accessibilityLabel={t('share_shoot.close')} />
        <View style={{ backgroundColor: colors.background, padding: spacing.lg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, gap: spacing.sm }}>
          <Text style={font.h2} accessibilityRole="header">
            {t('share_shoot.title')}
          </Text>
          <Muted>{t('share_shoot.intro')}</Muted>
          <Field label={t('share_shoot.place')} value={place} onChangeText={setPlace} placeholder={t('share_shoot.place_hint')} />
          <Button small variant="secondary" icon="location-outline" title={t('share_shoot.pick_place')} onPress={() => setPicker(true)} />
          <Field label={t('share_shoot.when')} value={when} onChangeText={setWhen} placeholder={t('share_shoot.when_hint')} />
          <Button
            icon="logo-whatsapp"
            title={t('share_shoot.whatsapp')}
            onPress={() => {
              void Linking.openURL(whatsappShareUrl(text())).catch(() => Share.share({ message: text() }));
              setOpen(false);
            }}
          />
          <Button
            variant="secondary"
            icon="share-outline"
            title={t('share_shoot.share')}
            onPress={() => {
              void Share.share({ message: text() });
              setOpen(false);
            }}
          />
        </View>
        <PickerSheet visible={picker} title={t('share_shoot.pick_place')} options={names} onPick={(v) => v && setPlace(v)} onClose={() => setPicker(false)} />
      </Modal>
    </>
  );
}
