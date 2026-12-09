import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Button, ChipSelect, Field, Muted, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { JOB_ROLES, postJob, type JobRole } from '../../src/lib/market';
import { useStore, type ProKind } from '../../src/store/AppStore';
import { font, spacing } from '../../src/theme';
import { REGIONS, type Region } from '../../src/types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function NewJob() {
  const store = useStore();
  const qc = useQueryClient();
  const kinds: ProKind[] = [...(store.studio ? (['studio'] as const) : []), ...(store.photographer ? (['photographer'] as const) : [])];
  const [kind, setKind] = useState<ProKind | null>(kinds[0] ?? null);
  const [role, setRole] = useState<JobRole>('photographer');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [region, setRegion] = useState<Region | null>(null);
  const [date, setDate] = useState('');
  const [pay, setPay] = useState('');
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!kind) return;
    if (date && !DATE.test(date.trim())) return Alert.alert(t('jobs.check_date'), t('jobs.date_hint'));
    setBusy(true);
    try {
      await postJob({ kind, role, title, details, region: region ?? '', shootDate: date.trim() || null, pay });
      void qc.invalidateQueries({ queryKey: ['jobs'] });
      void qc.invalidateQueries({ queryKey: ['my-jobs'] });
      Alert.alert(t('jobs.posted'), t('jobs.posted_text'));
      router.back();
    } catch (e) {
      const msg = String((e as Error).message);
      Alert.alert(t('jobs.not_posted'), msg.includes('RATE_LIMIT') ? t('store.rate_limit') : msg.includes('row-level security') ? t('jobs.page_not_live') : msg);
    } finally {
      setBusy(false);
    }
  };

  if (!kinds.length) return <Screen><Muted>{t('jobs.need_page')}</Muted></Screen>;
  return (
    <Screen>
      {kinds.length > 1 ? (
        <>
          <Text style={[font.label, { marginBottom: 6 }]}>{t('jobs.posted_by')}</Text>
          <ChipSelect options={kinds} value={kind} allowNone={false} onChange={(k: ProKind | null) => k && setKind(k)} labelOf={(k) => t(`jobs.as_${k}`)} />
        </>
      ) : null}
      <Text style={[font.label, { marginVertical: 6 }]}>{t('jobs.looking_for')}</Text>
      <ChipSelect options={JOB_ROLES} value={role} allowNone={false} onChange={(r: JobRole | null) => r && setRole(r)} labelOf={(r) => t(`jobs.role_${r}`)} />
      <Field label={t('jobs.title')} value={title} onChangeText={setTitle} maxLength={100} placeholder={t('jobs.title_hint')} style={{ marginTop: spacing.md }} />
      <Field label={t('jobs.details')} value={details} onChangeText={setDetails} multiline maxLength={2000} placeholder={t('jobs.details_hint')} style={{ minHeight: 110, textAlignVertical: 'top' }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('jobs.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <Field label={t('jobs.date')} value={date} onChangeText={setDate} maxLength={10} placeholder="2027-06-20" keyboardType="numbers-and-punctuation" style={{ marginTop: spacing.md }} />
      <Field label={t('jobs.pay')} value={pay} onChangeText={setPay} maxLength={60} placeholder={t('jobs.pay_hint')} />
      <Muted>{t('jobs.whatsapp_note')}</Muted>
      <Button title={t('jobs.post')} icon="send-outline" loading={busy} disabled={busy || title.trim().length < 3} onPress={send} style={{ marginTop: spacing.lg }} />
    </Screen>
  );
}
