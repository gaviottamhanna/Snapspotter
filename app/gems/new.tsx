import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { libraryAccess } from '../../src/pickImages';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, Switch, Text, View } from 'react-native';
import { Button, ChipSelect, Field, Muted, Row, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { MapLocationEditor, type MapLocationValue } from '../../src/components/MapLocation';
import { GEM_POINTS, gemErrorKey, submitGem } from '../../src/lib/gems';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, type Region } from '../../src/types';

/** Send a Hidden Gem: one photo the visitor took, a name, where it is and why it is special. */
export default function NewGem() {
  const store = useStore();
  const qc = useQueryClient();
  const [photo, setPhoto] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [region, setRegion] = useState<Region | null>(null);
  const [location, setLocation] = useState('');
  const [loc, setLoc] = useState<MapLocationValue>({ mapsUrl: '', pin: null });
  const [description, setDescription] = useState('');
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    const perm = await libraryAccess();
    if (!perm.granted) return Alert.alert(t('gems.photo_permission'));
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
  };

  const ready = !!photo && title.trim().length >= 3 && location.trim().length >= 3 && description.trim().length >= 10 && own;

  const send = async () => {
    if (!ready || !store.authUid) return;
    setBusy(true);
    try {
      await submitGem(store.authUid, { title, region, location, description, photoUri: photo!, pin: loc.pin });
      await qc.invalidateQueries({ queryKey: ['gems-mine'] });
      Alert.alert(t('gems.sent_title'), t('gems.sent_text', { points: GEM_POINTS }));
      router.back();
    } catch (e) {
      const key = gemErrorKey(e);
      Alert.alert(t('gems.not_sent'), key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('gems.form_intro', { points: GEM_POINTS })}</Muted>
      <Pressable
        onPress={() => void pick()}
        style={{ height: 190, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginBottom: spacing.lg }}
      >
        {photo ? (
          <Image source={{ uri: photo }} style={{ width: '100%', height: '100%' }} />
        ) : (
          <View style={{ alignItems: 'center', gap: 6 }}>
            <Ionicons name="camera-outline" size={30} color={colors.textMuted} />
            <Muted>{t('gems.add_photo')}</Muted>
          </View>
        )}
      </Pressable>
      <Field label={t('gems.name')} value={title} onChangeText={setTitle} maxLength={100} placeholder={t('gems.name_hint')} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('gems.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <Field
        label={t('gems.where')}
        value={location}
        onChangeText={setLocation}
        maxLength={300}
        placeholder={t('gems.where_hint')}
        style={{ marginTop: spacing.md }}
      />
      {/* Owner (16 Dec 2026): the gem shows on the app's map; the exact spot is optional. */}
      <MapLocationEditor value={loc} onChange={setLoc} intro={t('gems.map_intro')} atPlace={t('gems.map_here')} />
      <Field label={t('gems.why')} value={description} onChangeText={setDescription} multiline maxLength={2000} placeholder={t('gems.why_hint')} />
      <Row style={{ marginBottom: spacing.lg, alignItems: 'flex-start' }}>
        <Switch value={own} onValueChange={setOwn} />
        <Text style={[font.small, { flex: 1, color: colors.text }]}>{t('gems.own_photo')}</Text>
      </Row>
      <Button title={t('gems.send_for_review')} icon="send" disabled={!ready} loading={busy} onPress={() => void send()} />
    </Screen>
  );
}
