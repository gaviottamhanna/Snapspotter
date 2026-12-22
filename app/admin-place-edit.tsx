import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { Button, ChipSelect, Empty, Field, Muted, Screen, Section, Toggle } from '../src/components/ui';
import * as remote from '../src/lib/remote';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { colors, font, spacing } from '../src/theme';
import { LOCATION_ENVIRONMENTS, LOCATION_FEATURES, LOCATION_STYLES, LOCATION_USES, PLACE_TYPES, REGIONS } from '../src/types';
import { t } from '../src/i18n';

const ENTRY = ['free', 'paid', 'check'] as const;

/** Admin: edit any place's texts (English and Arabic), type, region, hours, entry price and visibility. */
export default function AdminPlaceEdit() {
  const store = useStore();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [form, setForm] = useState<remote.AdminPlaceEdit | null>(null);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id || !backendEnabled || !store.isAdmin) return;
    remote
      .adminGetPlace(id)
      .then(setForm)
      .catch((e) => setError(e instanceof Error ? e.message : String(e)));
  }, [id, store.isAdmin]);

  if (!store.isAdmin) return <Empty icon="lock-closed-outline" title={t('admin.admins_only')} />;
  if (error) return <Empty icon="alert-circle-outline" title={t('admin.could_not_load_admin_data')} text={error} />;
  if (!form) return <Empty icon="hourglass-outline" title={t('admin.loading')} />;

  const set = <K extends keyof remote.AdminPlaceEdit>(k: K, v: remote.AdminPlaceEdit[K]) => setForm({ ...form, [k]: v });
  const text = (k: keyof remote.AdminPlaceEdit) => (form[k] as string | null) ?? '';
  const orNull = (s: string | null) => (s && s.trim() ? s.trim() : null);

  const save = async () => {
    if (!form.name.trim()) return Alert.alert(t('admin_places.title'), t('admin_places.name_needed'));
    setSaving(true);
    try {
      await remote.adminUpdatePlace(id!, {
        ...form,
        name: form.name.trim(),
        name_ar: orNull(form.name_ar),
        description: orNull(form.description),
        description_ar: orNull(form.description_ar),
        hours: orNull(form.hours),
        best_time: orNull(form.best_time),
        best_time_ar: orNull(form.best_time_ar),
        warning: orNull(form.warning),
        warning_ar: orNull(form.warning_ar),
        entry_fee: form.entry_status === 'paid' ? orNull(form.entry_fee) : null,
        entry_fee_ar: form.entry_status === 'paid' ? orNull(form.entry_fee_ar) : null,
        facilities: orNull(form.facilities ?? null),
        facilities_ar: orNull(form.facilities_ar ?? null),
        styles: form.styles ?? [],
        suitable_for: form.suitable_for ?? [],
        features: form.features ?? [],
      });
      Alert.alert(t('admin_places.title'), t('admin_places.saved'));
      router.back();
    } catch (e) {
      Alert.alert(t('admin_places.title'), e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Section title={t('admin_places.names')}>
        <Field label={t('admin_places.name_en')} value={form.name} onChangeText={(v) => set('name', v)} />
        <Field label={t('admin_places.name_ar')} value={text('name_ar')} onChangeText={(v) => set('name_ar', v)} style={{ writingDirection: 'rtl', textAlign: 'right' }} />
      </Section>

      <Section title={t('admin_places.about')}>
        <Field label={t('admin_places.description_en')} value={text('description')} onChangeText={(v) => set('description', v)} multiline />
        <Field label={t('admin_places.description_ar')} value={text('description_ar')} onChangeText={(v) => set('description_ar', v)} multiline style={{ writingDirection: 'rtl', textAlign: 'right' }} />
      </Section>

      <Section title={t('admin_places.type')}>
        <ChipSelect options={PLACE_TYPES} value={form.type as never} onChange={(v) => set('type', v)} />
      </Section>
      <Section title={t('admin_places.region')}>
        <ChipSelect options={REGIONS} value={form.region as never} onChange={(v) => set('region', v)} />
      </Section>

      <Section title={t('admin_places.visit')}>
        <Field label={t('admin_places.hours')} value={text('hours')} onChangeText={(v) => set('hours', v)} />
        <Field label={t('admin_places.best_time_en')} value={text('best_time')} onChangeText={(v) => set('best_time', v)} />
        <Field label={t('admin_places.best_time_ar')} value={text('best_time_ar')} onChangeText={(v) => set('best_time_ar', v)} style={{ writingDirection: 'rtl', textAlign: 'right' }} />
      </Section>

      <Section title={t('admin_places.entry')}>
        <ChipSelect
          options={ENTRY}
          value={form.entry_status}
          labelOf={(o) => t(`admin_places.entry_${o}`)}
          onChange={(v) => set('entry_status', v)}
        />
        {form.entry_status === 'paid' ? (
          <>
            <Field label={t('admin_places.fee_en')} placeholder="500,000 LBP" value={text('entry_fee')} onChangeText={(v) => set('entry_fee', v)} style={{ marginTop: spacing.md }} />
            <Field label={t('admin_places.fee_ar')} value={text('entry_fee_ar')} onChangeText={(v) => set('entry_fee_ar', v)} style={{ writingDirection: 'rtl', textAlign: 'right' }} />
          </>
        ) : null}
      </Section>

      {/* Owner (22 Dec 2026): location details and filters; prices are the location owner's. */}
      <Section title={t('location_details.title')}>
        <Toggle label={t('location_details.bookable')} hint={t('location_details.bookable_hint')} value={!!form.is_rental} onChange={(v) => set('is_rental', v)} />
        <Field label={t('location_new.max_people')} value={form.max_people ? String(form.max_people) : ''} onChangeText={(v) => set('max_people', Number(v.replace(/\D/g, '')) || null)} keyboardType="number-pad" />
        <Text style={[font.label, { marginBottom: 6 }]}>{t('location_details.suitable_for')}</Text>
        <ChipSelect multi options={LOCATION_USES} value={(form.suitable_for ?? []) as never} onChange={(v) => set('suitable_for', v)} labelOf={(o) => t(`location_details.use_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.style')}</Text>
        <ChipSelect multi options={LOCATION_STYLES} value={(form.styles ?? []) as never} onChange={(v) => set('styles', v)} labelOf={(o) => t(`location_details.style_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.environment')}</Text>
        <ChipSelect options={LOCATION_ENVIRONMENTS} value={(form.environment ?? null) as never} onChange={(v) => set('environment', v)} labelOf={(o) => t(`location_details.env_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.features')}</Text>
        <ChipSelect multi options={LOCATION_FEATURES} value={(form.features ?? []) as never} onChange={(v) => set('features', v)} labelOf={(o) => t(`location_details.feature_${o}`)} />
        <Field label={t('location_details.facilities')} value={text('facilities')} onChangeText={(v) => set('facilities', v)} placeholder={t('location_details.facilities_hint')} style={{ marginTop: spacing.lg }} />
        <Field label={t('location_details.facilities') + ' (AR)'} value={text('facilities_ar')} onChangeText={(v) => set('facilities_ar', v)} style={{ writingDirection: 'rtl', textAlign: 'right' }} />
      </Section>

      <Section title={t('admin_places.warning')}>
        <Field label={t('admin_places.warning_en')} value={text('warning')} onChangeText={(v) => set('warning', v)} multiline />
        <Field label={t('admin_places.warning_ar')} value={text('warning_ar')} onChangeText={(v) => set('warning_ar', v)} multiline style={{ writingDirection: 'rtl', textAlign: 'right' }} />
      </Section>

      <Toggle label={t('admin_places.hidden_gem')} value={!!form.hidden_gem} onChange={(v) => set('hidden_gem', v)} />
      <Toggle label={t('admin_places.hide')} hint={t('admin_places.hide_hint')} value={!!form.hidden} onChange={(v) => set('hidden', v)} />
      {form.hidden ? <Text style={[font.small, { color: colors.danger }]}>{t('admin_places.hidden_now')}</Text> : null}

      <Muted style={{ marginTop: spacing.md }}>{t('admin_places.photos_note')}</Muted>
      <Button title={t('admin_places.save')} onPress={save} loading={saving} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
