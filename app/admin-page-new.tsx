import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { ContactFields, checkContact } from '../src/components/contact';
import { Photo } from '../src/components/Photo';
import { Button, Chip, ChipSelect, Empty, Field, Muted, Row, Screen } from '../src/components/ui';
import * as remote from '../src/lib/remote';
import { pickImages } from '../src/pickImages';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, radius, spacing } from '../src/theme';
import { PLACE_TYPES, REGIONS, type PlaceType, type Region } from '../src/types';
import { t } from '../src/i18n';

const KINDS: remote.PageKind[] = ['photographer', 'studio', 'place'];

/** Admin: create an unclaimed page for a photographer, studio or location, to invite its owner. */
export default function AdminPageNew() {
  const store = useStore();
  const [kind, setKind] = useState<remote.PageKind>('photographer');
  const [name, setName] = useState('');
  const [region, setRegion] = useState<Region | null>(null);
  const [type, setType] = useState<PlaceType | null>(null);
  const [contact, setContact] = useState({ whatsapp: '', instagram: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (!backendEnabled) return <Empty icon="cloud-offline-outline" title={t('admin_pages.create')} text={t('admin_pages.needs_backend')} />;

  const checked = checkContact(contact);
  const valid = name.trim() && region && (kind !== 'place' || type) && !checked.errors.whatsapp && !checked.errors.instagram;

  const save = async () => {
    if (!valid || !store.authUid) return;
    setSaving(true);
    try {
      await remote.adminCreatePage(store.authUid, {
        kind,
        name: name.trim(),
        region: region!,
        type: type ?? undefined,
        whatsapp: checked.whatsapp,
        instagram: checked.instagram,
        photos,
      });
      Alert.alert(t('admin_pages.created'), t('admin_pages.created_text'));
      router.back();
    } catch (e) {
      Alert.alert(t('admin_pages.failed'), e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Text style={[font.label, { marginBottom: 6 }]}>{t('admin_pages.kind')}</Text>
      <Row style={{ marginBottom: spacing.lg }}>
        {KINDS.map((k) => (
          <Chip key={k} label={t(`admin_pages.${k}`)} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </Row>

      <Field label={t('admin_pages.name')} value={name} onChangeText={setName} />

      <Text style={[font.label, { marginBottom: 6 }]}>{t('admin_pages.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />

      {kind === 'place' ? (
        <>
          <Text style={[font.label, { marginBottom: 6 }]}>{t('admin_pages.type')}</Text>
          <ChipSelect options={PLACE_TYPES} value={type} onChange={setType} />
          <View style={{ height: spacing.lg }} />
        </>
      ) : null}

      <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.lg }}>{t('admin_pages.whatsapp_hint')}</Muted>

      <Text style={[font.label, { marginBottom: 6 }]}>{t('admin_pages.photos')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {photos.map((u, i) => (
          <Pressable key={u + i} onLongPress={() => setPhotos(photos.filter((_, j) => j !== i))}>
            <Photo uri={u} style={{ width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.surface }} />
          </Pressable>
        ))}
      </View>
      <Button
        title={t('admin_pages.add_photos')}
        icon="add"
        variant="secondary"
        style={{ marginTop: spacing.sm }}
        onPress={async () => setPhotos([...photos, ...(await pickImages(true))])}
      />

      <Button title={saving ? t('admin_pages.saving') : t('admin_pages.save')} style={{ marginTop: spacing.xl }} disabled={!valid || saving} onPress={save} />
    </Screen>
  );
}
