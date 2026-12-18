import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Image } from 'react-native';
import { MapLocationEditor, type MapLocationValue } from '../src/components/MapLocation';
import { Button, ChipSelect, Empty, Field, Muted, Screen, Section, Toggle } from '../src/components/ui';
import { t } from '../src/i18n';
import { adminGemToPlace, adminGems, gemErrorKey, type AdminGem, type GemPlaceForm } from '../src/lib/gems';
import { useStore } from '../src/store/AppStore';
import { colors, radius, spacing } from '../src/theme';
import { PLACE_TYPES, REGIONS } from '../src/types';

const ENTRY = ['free', 'paid', 'check'] as const;
const rtl = { writingDirection: 'rtl', textAlign: 'right' } as const;

/** What the sender wrote, as a starting point the admin completes after their own research. */
function draftOf(g: AdminGem): Omit<GemPlaceForm, 'lat' | 'lng'> {
  const desc = [g.description, g.howToGet ? `${t('gems.how_to_get')}: ${g.howToGet}` : '', g.tips].filter(Boolean).join('\n\n');
  return {
    name: g.title, nameAr: '', type: 'Nature', region: g.region ?? '', description: desc, descriptionAr: '',
    bestTime: g.bestTime, bestTimeAr: '', hours: '',
    entryStatus: g.entry === 'free' ? 'free' : g.entry === 'paid' ? 'paid' : 'check',
    entryFee: g.entryFee, entryFeeAr: '', parking: g.parking === 'yes' ? true : g.parking === 'no' ? false : null,
    warning: '', warningAr: '',
  };
}

/**
 * Owner (18 Dec 2026): "Make it a place" — an approved Hidden Gem becomes a full place like Raouche,
 * with the admin's researched details. The photo is copied with the sender's credit.
 */
export default function AdminGemPlace() {
  const store = useStore();
  const qc = useQueryClient();
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({ queryKey: ['admin-gems', 'approved'], queryFn: () => adminGems('approved'), enabled: store.isAdmin });
  const gem = (q.data ?? []).find((g) => g.id === id);
  const [form, setForm] = useState<Omit<GemPlaceForm, 'lat' | 'lng'> | null>(null);
  const [loc, setLoc] = useState<MapLocationValue>({ mapsUrl: '', pin: null });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (gem && !form) {
      setForm(draftOf(gem));
      if (gem.coords) setLoc({ mapsUrl: '', pin: gem.coords });
    }
  }, [gem, form]);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (q.isLoading) return <Empty icon="hourglass-outline" title={t('admin.loading')} />;
  if (!gem) return <Empty icon="diamond-outline" title={t('admin_gems.not_found')} />;
  if (!form) return null;

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm({ ...form, [k]: v });
  const ready = form.name.trim().length >= 2 && !!loc.pin && !!form.region;

  const save = async () => {
    if (!loc.pin) return Alert.alert(t('admin_gems.make_place'), t('admin_gems.pin_needed'));
    setSaving(true);
    try {
      const placeId = await adminGemToPlace(gem.id, { ...form, lat: loc.pin.latitude, lng: loc.pin.longitude });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin-gems'] }),
        qc.invalidateQueries({ queryKey: ['public-gems'] }),
        store.refresh(),
      ]);
      Alert.alert(t('admin_gems.place_done_title'), t('admin_gems.place_done_text'));
      router.replace(`/place/${placeId}`);
    } catch (e) {
      const key = gemErrorKey(e);
      Alert.alert(t('admin_featured.failed'), key ? t(key) : e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Image source={{ uri: gem.photoUrl }} style={{ width: '100%', height: 200, borderRadius: radius.sm, backgroundColor: colors.border }} />
      <Muted style={{ marginTop: spacing.sm }}>{t('admin_gems.place_intro', { name: gem.userName || 'SnapSpotter' })}</Muted>

      <Section title={t('admin_places.names')}>
        <Field label={t('admin_places.name_en')} value={form.name} onChangeText={(v) => set('name', v)} />
        <Field label={t('admin_places.name_ar')} value={form.nameAr} onChangeText={(v) => set('nameAr', v)} style={rtl} />
      </Section>

      <Section title={t('admin_places.about')}>
        <Field label={t('admin_places.description_en')} value={form.description} onChangeText={(v) => set('description', v)} multiline />
        <Field label={t('admin_places.description_ar')} value={form.descriptionAr} onChangeText={(v) => set('descriptionAr', v)} multiline style={rtl} />
      </Section>

      <Section title={t('admin_places.type')}>
        <ChipSelect options={PLACE_TYPES} value={form.type as never} onChange={(v) => set('type', v ?? 'Nature')} />
      </Section>
      <Section title={t('admin_places.region')}>
        <ChipSelect options={REGIONS} value={form.region as never} onChange={(v) => set('region', v ?? '')} />
      </Section>

      {/* The exact spot is required for a place: paste a Google Maps link found while researching. */}
      <MapLocationEditor value={loc} onChange={setLoc} intro={t('admin_gems.pin_intro')} atPlace={t('gems.map_here')} />

      <Section title={t('admin_places.visit')}>
        <Field label={t('admin_places.hours')} value={form.hours} onChangeText={(v) => set('hours', v)} />
        <Field label={t('admin_places.best_time_en')} value={form.bestTime} onChangeText={(v) => set('bestTime', v)} />
        <Field label={t('admin_places.best_time_ar')} value={form.bestTimeAr} onChangeText={(v) => set('bestTimeAr', v)} style={rtl} />
      </Section>

      <Section title={t('admin_places.entry')}>
        <ChipSelect options={ENTRY} value={form.entryStatus} labelOf={(o) => t(`admin_places.entry_${o}`)} onChange={(v) => set('entryStatus', v ?? 'check')} />
        {form.entryStatus === 'paid' ? (
          <>
            <Field label={t('admin_places.fee_en')} placeholder="500,000 LBP" value={form.entryFee} onChangeText={(v) => set('entryFee', v)} style={{ marginTop: spacing.md }} />
            <Field label={t('admin_places.fee_ar')} value={form.entryFeeAr} onChangeText={(v) => set('entryFeeAr', v)} style={rtl} />
          </>
        ) : null}
      </Section>

      <Toggle label={t('gems.parking')} value={form.parking === true} onChange={(v) => set('parking', v)} />

      <Section title={t('admin_places.warning')}>
        <Field label={t('admin_places.warning_en')} value={form.warning} onChangeText={(v) => set('warning', v)} multiline />
        <Field label={t('admin_places.warning_ar')} value={form.warningAr} onChangeText={(v) => set('warningAr', v)} multiline style={rtl} />
      </Section>

      {!ready ? <Muted style={{ marginTop: spacing.md }}>{t('admin_gems.place_needs')}</Muted> : null}
      <Button title={t('admin_gems.make_place')} icon="location" onPress={() => void save()} loading={saving} disabled={!ready} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
