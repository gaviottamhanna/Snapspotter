import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { MiniSessionCard, dayLabel } from '../../src/components/MiniSessions';
import { Button, Chip, ChipSelect, Empty, Field, Muted, Row, Screen, Section } from '../../src/components/ui';
import { t } from '../../src/i18n';
import {
  checkMiniSession, deleteMiniSession, miniErrorKey, myMiniSessions, saveMiniSession, setSpotsTaken, beirutToday, type MiniSession,
} from '../../src/lib/miniSessions';
import type { ProKind } from '../../src/lib/plans';
import { nextDays } from '../../src/lib/sun';
import { backendEnabled } from '../../src/lib/supabase';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

const EMPTY = { title: '', location: '', date: '', timeNote: '', durationMin: '15', price: '', slots: '10', notes: '' };
type Form = typeof EMPTY;

/** Pro → Mini sessions (owner, 13 Dec 2026): announce short sessions on a set day; clients book on WhatsApp. */
export default function MyMiniSessions() {
  const store = useStore();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ kind?: ProKind }>();
  const kinds: ProKind[] = [...(store.photographer ? ['photographer' as const] : []), ...(store.studio ? ['studio' as const] : [])];
  const [kind, setKind] = useState<ProKind>(params.kind && kinds.includes(params.kind) ? params.kind : kinds[0] ?? 'photographer');
  const uid = store.authUid;
  const live = backendEnabled && !!uid && kinds.length > 0;
  const list = useQuery({ queryKey: ['mini-mine', kind], queryFn: () => myMiniSessions(kind, uid!), enabled: live });
  const [form, setForm] = useState<Form>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const days = useMemo(() => nextDays(120), []);

  if (!live) return <Empty icon="calendar-outline" title={t('mini.title')} text={t('mini.need_page')} />;

  const pageLive = (kind === 'photographer' ? store.photographer?.status : store.studio?.status) === 'published';
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ['mini-mine'] }), qc.invalidateQueries({ queryKey: ['mini-upcoming'] })]);
  const fail = (e: unknown) => {
    const key = miniErrorKey(e);
    Alert.alert(t('mini.title'), key ? t(key) : e instanceof Error ? e.message : String(e));
  };

  const save = async () => {
    const errs = checkMiniSession(form);
    setErrors(errs);
    if (errs.length) return;
    setBusy(true);
    try {
      await saveMiniSession(
        kind,
        uid!,
        {
          title: form.title, location: form.location, date: form.date, timeNote: form.timeNote || null, durationMin: Number(form.durationMin),
          priceUsd: form.price.trim() ? Number(form.price) : null, slots: Number(form.slots), notes: form.notes || null,
        },
        editing ?? undefined,
      );
      setForm(EMPTY);
      setEditing(null);
      await refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const edit = (s: MiniSession) => {
    setEditing(s.id);
    setErrors([]);
    setForm({
      title: s.title, location: s.location, date: s.date, timeNote: s.timeNote ?? '', durationMin: String(s.durationMin),
      price: s.priceUsd == null ? '' : String(s.priceUsd), slots: String(s.slots), notes: s.notes ?? '',
    });
  };
  const remove = (s: MiniSession) =>
    Alert.alert(t('mini.delete_title'), s.title, [
      { text: t('gems.cancel'), style: 'cancel' },
      { text: t('mini.delete'), style: 'destructive', onPress: () => void deleteMiniSession(s.id).then(refresh, fail) },
    ]);
  const taken = (s: MiniSession, n: number) => void setSpotsTaken(s.id, Math.max(0, Math.min(s.slots, n))).then(refresh, fail);

  const today = beirutToday();
  const mine = list.data ?? [];
  const upcoming = mine.filter((s) => s.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = mine.filter((s) => s.date < today);
  const dateChoices = form.date && !days.includes(form.date) ? [form.date, ...days] : days;

  return (
    <Screen edges={[]}>
      <Muted>{t('mini.intro')}</Muted>
      {kinds.length > 1 ? (
        <Row style={{ marginTop: spacing.md }}>
          {kinds.map((k) => (
            <Chip key={k} label={t(k === 'photographer' ? 'mini.my_photographer_page' : 'mini.my_studio_page')} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </Row>
      ) : null}
      {!pageLive ? <Muted style={{ marginTop: spacing.sm, color: colors.warning }}>{t('mini.page_not_live')}</Muted> : null}

      <Section title={editing ? t('mini.edit_session') : t('mini.new_session')}>
        <Field label={t('mini.f_title')} value={form.title} onChangeText={set('title')} placeholder={t('mini.f_title_ph')} maxLength={80} />
        <Field label={t('mini.f_location')} value={form.location} onChangeText={set('location')} placeholder={t('mini.f_location_ph')} maxLength={120} />
        <Text style={[font.label, { marginBottom: 6 }]}>{t('mini.f_date')}</Text>
        <ChipSelect options={dateChoices} value={form.date || null} onChange={(v: string | null) => set('date')(v ?? '')} labelOf={dayLabel} />
        <View style={{ height: spacing.lg }} />
        <Field label={t('mini.f_time')} value={form.timeNote} onChangeText={set('timeNote')} placeholder={t('mini.f_time_ph')} maxLength={40} />
        <Row style={{ gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Field label={t('mini.f_duration')} value={form.durationMin} onChangeText={set('durationMin')} keyboardType="number-pad" maxLength={3} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('mini.f_slots')} value={form.slots} onChangeText={set('slots')} keyboardType="number-pad" maxLength={3} />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('mini.f_price')} value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" maxLength={6} placeholder={t('mini.f_price_ph')} />
          </View>
        </Row>
        <Field label={t('mini.f_notes')} value={form.notes} onChangeText={set('notes')} multiline maxLength={500} placeholder={t('mini.f_notes_ph')} />
        {errors.length ? (
          <View style={{ padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, marginBottom: spacing.md }}>
            {errors.map((k) => (
              <Text key={k} style={[font.small, { color: colors.danger }]}>
                • {t(k)}
              </Text>
            ))}
          </View>
        ) : null}
        <Row>
          {editing ? (
            <Button title={t('gems.cancel')} variant="secondary" style={{ flex: 1 }} onPress={() => (setEditing(null), setForm(EMPTY), setErrors([]))} />
          ) : null}
          <Button title={busy ? t('mini.saving') : editing ? t('mini.save') : t('mini.publish')} icon="calendar-outline" style={{ flex: 1 }} disabled={busy} onPress={() => void save()} />
        </Row>
      </Section>

      <Section title={t('mini.upcoming')}>
        {upcoming.length ? (
          upcoming.map((s) => (
            <MiniSessionCard key={s.id} s={s}>
              <Row style={{ marginTop: spacing.sm, alignItems: 'center' }}>
                <Button title="−" small variant="secondary" onPress={() => taken(s, s.slotsTaken - 1)} />
                <Text style={[font.label, { flex: 1, textAlign: 'center' }]}>{t('mini.taken', { taken: s.slotsTaken, slots: s.slots })}</Text>
                <Button title="+" small variant="secondary" onPress={() => taken(s, s.slotsTaken + 1)} />
              </Row>
              <Row style={{ marginTop: spacing.sm }}>
                <Button title={t('mini.edit')} small variant="secondary" style={{ flex: 1 }} onPress={() => edit(s)} />
                <Button title={t('mini.delete')} small variant="danger" style={{ flex: 1 }} onPress={() => remove(s)} />
              </Row>
            </MiniSessionCard>
          ))
        ) : (
          <Muted>{t('mini.none_yet')}</Muted>
        )}
      </Section>
      {past.length ? (
        <Section title={t('mini.past')}>
          {past.slice(0, 10).map((s) => (
            <MiniSessionCard key={s.id} s={s} muted>
              <Button title={t('mini.delete')} small variant="ghost" onPress={() => remove(s)} />
            </MiniSessionCard>
          ))}
        </Section>
      ) : null}
    </Screen>
  );
}
