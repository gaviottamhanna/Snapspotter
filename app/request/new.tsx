import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Button, ChipSelect, Empty, formatDay, Field, Muted, Row, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { RequestKind } from '../../src/types';
import { Photo } from '../../src/components/Photo';
import { t } from '../../src/i18n';
import { placeThumb } from '../../src/lib/images';

const TIMES = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', 'Sunset'] as const;
const LOCATION_SHOOTS = ['Portrait', 'Fashion', 'Wedding', 'Commercial', 'Video', 'Product', 'Other'] as const;

/** Next 21 days as quick-pick chips: stored as "2026-12-12", shown with formatDay ("Sat 12 Dec"). */
const nextDays = () =>
  Array.from({ length: 21 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });

export default function NewRequest() {
  const { kind, id } = useLocalSearchParams<{ kind: RequestKind; id: string }>();
  const store = useStore();
  const days = useMemo(nextDays, []);

  const target = useMemo(() => {
    if (kind === 'photographer') {
      const p = store.photographers.find((x) => x.id === id);
      return p && { name: p.name, image: p.avatar || p.portfolio[0], services: [...p.specialties, ...p.packages.map((x) => x.name)] };
    }
    if (kind === 'studio_rental' || kind === 'studio_session') {
      const s = store.studios.find((x) => x.id === id);
      return s && { name: s.name, image: s.images[0], services: kind === 'studio_rental' ? ['Studio rental'] : ['Photoshoot at the studio'] };
    }
    if (kind === 'location') {
      const p = store.places.find((x) => x.id === id);
      return p && { name: p.name, image: placeThumb(p.images[0]), services: [...LOCATION_SHOOTS], maxPeople: p.maxPeople, min: p.minBookingHours };
    }
    if (kind === 'collaboration') {
      const c = store.creators.find((x) => x.id === id);
      return c && { name: c.name, image: c.avatar || c.samples[0], services: [] as string[] };
    }
  }, [kind, id, store.photographers, store.studios, store.places, store.creators]);

  const [service, setService] = useState<string | null>(target?.services.length === 1 ? target.services[0] : null);
  const [idea, setIdea] = useState('');
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [duration, setDuration] = useState(String((target as { min?: number })?.min ?? 2));
  const [people, setPeople] = useState('1');
  const [where, setWhere] = useState('');
  const [budget, setBudget] = useState('');
  const [notes, setNotes] = useState('');
  const [comp, setComp] = useState<'Paid' | 'Barter / content exchange' | null>(null);

  if (!target || !kind) return <Empty icon="alert-circle-outline" title={t('request_new.nothing_to_request')} />;

  const isCollab = kind === 'collaboration';
  const isLocation = kind === 'location';
  const maxPeople = (target as { maxPeople?: number }).maxPeople;
  const tooMany = maxPeople != null && Number(people) > maxPeople;
  const valid = (isCollab ? idea.trim().length > 3 && !!comp : !!service) && !!date && !tooMany;

  const send = () => {
    store.createRequest({
      kind,
      targetId: id,
      targetName: target.name,
      targetImage: target.image ?? '',
      serviceType: isCollab ? idea.trim() : service!,
      date: date!,
      time: time ?? 'Flexible',
      durationHours: Number(duration) || 1,
      people: Number(people) || 1,
      shootLocation: where.trim() || undefined,
      budget: budget.trim() || undefined,
      notes: notes.trim() || undefined,
      compensation: isCollab ? (comp === 'Paid' ? 'paid' : 'barter') : undefined,
    });
    router.replace({ pathname: '/request/sent', params: { name: target.name } });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={[]}>
        <Row style={{ marginBottom: spacing.xl }}>
          <Photo uri={target.image} thumb style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surface }} />
          <View style={{ flex: 1 }}>
            <Muted>
              {isCollab
                ? t('request_new.invite_to_collaborate')
                : kind === 'location'
                  ? t('request_new.request_this_location')
                  : kind === 'studio_rental'
                    ? t('request_new.request_studio_rental')
                    : kind === 'studio_session'
                      ? t('request_new.request_a_photoshoot')
                      : t('request_new.request_booking')}
            </Muted>
            <Text style={font.h2}>{target.name}</Text>
          </View>
        </Row>

        {isCollab ? (
          <>
            <Field label={t('request_new.collaboration_idea')} value={idea} onChangeText={setIdea} placeholder={t('request_new.e_g_summer_campaign_for')} />
            <Text style={[font.label, { marginBottom: 6 }]}>{t('request_new.offer')}</Text>
            <ChipSelect options={['Paid', 'Barter / content exchange'] as const} value={comp} onChange={setComp} />
            <View style={{ height: spacing.lg }} />
          </>
        ) : target.services.length > 1 ? (
          <>
            <Text style={[font.label, { marginBottom: 6 }]}>{isLocation ? t('request_new.type_of_shoot') : t('request_new.type_of_session_or_service')}</Text>
            <ChipSelect options={target.services} value={service} onChange={setService} />
            <View style={{ height: spacing.lg }} />
          </>
        ) : null}

        <Text style={[font.label, { marginBottom: 6 }]}>{isCollab ? t('request_new.proposed_date') : t('request_new.preferred_date')}</Text>
        <ChipSelect options={days} value={date} onChange={setDate} labelOf={formatDay} />
        <View style={{ height: spacing.md }} />
        <Text style={[font.label, { marginBottom: 6 }]}>{t('request_new.preferred_time')}</Text>
        <ChipSelect options={TIMES} value={time} onChange={setTime} />
        <View style={{ height: spacing.lg }} />

        {!isCollab && (
          <Row>
            <View style={{ flex: 1 }}>
              <Field label={t('request_new.duration_hours')} value={duration} onChangeText={setDuration} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label={t('request_new.number_of_people')}
                value={people}
                onChangeText={setPeople}
                keyboardType="number-pad"
                error={tooMany ? t('request_new.max_people', { count: maxPeople }) : undefined}
              />
            </View>
          </Row>
        )}

        {!isLocation && (
          <Field
            label={isCollab ? t('request_new.proposed_location') : t('request_new.shoot_location_if_known')}
            value={where}
            onChangeText={setWhere}
            placeholder={t('request_new.e_g_byblos_old_port')}
          />
        )}
        {!isCollab && <Field label={t('request_new.budget_optional')} value={budget} onChangeText={setBudget} placeholder={t('request_new.e_g_200')} />}
        <Field
          label={isCollab ? t('request_new.what_s_required_and_what') : t('request_new.notes_optional')}
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder={isCollab ? t('request_new.e_g_3_reels_10') : t('request_new.anything_they_should_know')}
        />

        <Button title={t('request_new.send_request')} disabled={!valid} onPress={send} />
        <Muted style={{ textAlign: 'center', marginTop: spacing.md }}>
          {t('request_new.the_booking_is_confirmed_only')}</Muted>
      </Screen>
    </KeyboardAvoidingView>
  );
}
