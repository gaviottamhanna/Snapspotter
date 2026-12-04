import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { Button, ChipSelect, Empty, Field, Muted, Row, Screen } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import type { RequestKind } from '../../src/types';

const TIMES = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', 'Sunset'] as const;
const LOCATION_SHOOTS = ['Portrait', 'Fashion', 'Wedding', 'Commercial', 'Video', 'Product', 'Other'] as const;

/** Next 21 days as quick-pick chips, e.g. "Sat 12 Dec". */
const nextDays = () =>
  Array.from({ length: 21 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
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
      return p && { name: p.name, image: p.images[0], services: [...LOCATION_SHOOTS], maxPeople: p.maxPeople, min: p.minBookingHours };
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

  if (!target || !kind) return <Empty icon="alert-circle-outline" title="Nothing to request" />;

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
          <Image source={{ uri: target.image }} style={{ width: 56, height: 56, borderRadius: radius.md, backgroundColor: colors.surface }} />
          <View style={{ flex: 1 }}>
            <Muted>
              {isCollab
                ? 'Invite to collaborate'
                : kind === 'location'
                  ? 'Request this location'
                  : kind === 'studio_rental'
                    ? 'Request studio rental'
                    : kind === 'studio_session'
                      ? 'Request a photoshoot'
                      : 'Request booking'}
            </Muted>
            <Text style={font.h2}>{target.name}</Text>
          </View>
        </Row>

        {isCollab ? (
          <>
            <Field label="Collaboration idea" value={idea} onChangeText={setIdea} placeholder="e.g. Summer campaign for our studio" />
            <Text style={[font.label, { marginBottom: 6 }]}>Offer</Text>
            <ChipSelect options={['Paid', 'Barter / content exchange'] as const} value={comp} onChange={setComp} />
            <View style={{ height: spacing.lg }} />
          </>
        ) : target.services.length > 1 ? (
          <>
            <Text style={[font.label, { marginBottom: 6 }]}>{isLocation ? 'Type of shoot' : 'Type of session or service'}</Text>
            <ChipSelect options={target.services} value={service} onChange={setService} />
            <View style={{ height: spacing.lg }} />
          </>
        ) : null}

        <Text style={[font.label, { marginBottom: 6 }]}>{isCollab ? 'Proposed date' : 'Preferred date'}</Text>
        <ChipSelect options={days} value={date} onChange={setDate} />
        <View style={{ height: spacing.md }} />
        <Text style={[font.label, { marginBottom: 6 }]}>Preferred time</Text>
        <ChipSelect options={TIMES} value={time} onChange={setTime} />
        <View style={{ height: spacing.lg }} />

        {!isCollab && (
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Duration (hours)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label="Number of people"
                value={people}
                onChangeText={setPeople}
                keyboardType="number-pad"
                error={tooMany ? `Max ${maxPeople} people` : undefined}
              />
            </View>
          </Row>
        )}

        {!isLocation && (
          <Field
            label={isCollab ? 'Proposed location' : 'Shoot location (if known)'}
            value={where}
            onChangeText={setWhere}
            placeholder="e.g. Byblos old port"
          />
        )}
        {!isCollab && <Field label="Budget (optional)" value={budget} onChangeText={setBudget} placeholder="e.g. $200" />}
        <Field
          label={isCollab ? "What's required and what you offer" : 'Notes (optional)'}
          value={notes}
          onChangeText={setNotes}
          multiline
          placeholder={isCollab ? 'e.g. 3 reels + 10 photos, we provide styling and edits' : 'Anything they should know'}
        />

        <Button title="Send request" disabled={!valid} onPress={send} />
        <Muted style={{ textAlign: 'center', marginTop: spacing.md }}>
          The booking is confirmed only after both sides agree on price and time.
        </Muted>
      </Screen>
    </KeyboardAvoidingView>
  );
}
