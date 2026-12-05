import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { Button, ChipSelect, Empty, Field, Muted, Screen, Section } from '../src/components/ui';
import { t } from '../src/i18n';
import { placeName } from '../src/lib/localized';
import { useStore } from '../src/store/AppStore';
import { font, spacing } from '../src/theme';
import type { Place } from '../src/types';
import { WarningPresets } from '../src/components/WarningPresets';

const rtlInput = { textAlign: 'right', writingDirection: 'rtl' } as const;
const CROWD = ['quiet', 'medium', 'busy'] as const;

/** Admin → a place → "Edit visitor info": best time, crowd level, permit and warning, in both languages. */
export default function PlaceInfo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const place = store.places.find((p) => p.id === id);
  const [en, setEn] = useState({ bestTime: place?.bestTime ?? '', permitNote: place?.permitNote ?? '', warning: place?.warning ?? '' });
  const [ar, setAr] = useState({ bestTime: place?.bestTimeAr ?? '', permitNote: place?.permitNoteAr ?? '', warning: place?.warningAr ?? '' });
  const [crowd, setCrowd] = useState<Place['crowd'] | null>(place?.crowd ?? null);
  const [busy, setBusy] = useState(false);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (!place) return <Empty icon="location-outline" title={t('place_info.not_found')} />;

  const save = async () => {
    setBusy(true);
    const clean = (v: string) => v.trim() || undefined;
    const res = await store.setPlaceInfo(place.id, {
      bestTime: clean(en.bestTime),
      permitNote: clean(en.permitNote),
      warning: clean(en.warning),
      bestTimeAr: clean(ar.bestTime),
      permitNoteAr: clean(ar.permitNote),
      warningAr: clean(ar.warning),
      crowd: crowd ?? undefined,
    });
    setBusy(false);
    if (!res.ok) return Alert.alert(t('place_info.not_saved'), res.error);
    router.back();
  };

  return (
    <Screen edges={[]}>
      <Text style={font.h2}>{placeName(place)}</Text>
      <Muted style={{ marginTop: 4 }}>{t('place_info.intro')}</Muted>

      <Section title={t('location_new.visitor_info')}>
        <Field label={t('place_id.best_time')} value={en.bestTime} onChangeText={(v) => setEn({ ...en, bestTime: v })} placeholder={t('location_new.best_time_hint')} />
        <Muted style={{ marginBottom: 6 }}>{t('place_id.crowd')}</Muted>
        <ChipSelect options={CROWD} value={crowd ?? null} onChange={setCrowd} labelOf={(c) => t(`place_id.crowd_${c}`)} />
        <View style={{ height: spacing.lg }} />
        <Field label={t('place_id.permit')} value={en.permitNote} onChangeText={(v) => setEn({ ...en, permitNote: v })} placeholder={t('location_new.permit_hint')} />
        <Field label={t('place_id.warning')} value={en.warning} onChangeText={(v) => setEn({ ...en, warning: v })} multiline placeholder={t('location_new.warning_hint')} />
        <WarningPresets
          en={en.warning}
          ar={ar.warning}
          onChange={(w, wAr) => {
            setEn({ ...en, warning: w });
            setAr({ ...ar, warning: wAr });
          }}
        />
      </Section>

      <Section title={t('location_new.arabic_version')}>
        <Field label={t('location_new.best_time_ar')} value={ar.bestTime} onChangeText={(v) => setAr({ ...ar, bestTime: v })} style={rtlInput} />
        <Field label={t('location_new.permit_ar')} value={ar.permitNote} onChangeText={(v) => setAr({ ...ar, permitNote: v })} style={rtlInput} />
        <Field label={t('location_new.warning_ar')} value={ar.warning} onChangeText={(v) => setAr({ ...ar, warning: v })} multiline style={rtlInput} />
      </Section>

      <Button title={t('place_info.save')} icon="checkmark" loading={busy} onPress={save} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
