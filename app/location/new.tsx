import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { Button, Chip, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import * as Location from 'expo-location';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { REGION_CENTERS } from '../../src/data/mock';
import { newId } from '../../src/lib/ids';
import { pickImages } from '../../src/pickImages';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { LOCATION_ENVIRONMENTS, LOCATION_FEATURES, LOCATION_STYLES, LOCATION_USES, REGIONS, type Coords, type LocationEnvironment, type LocationFeature, type LocationStyle, type LocationUse, type Place, type PlaceType, type Region } from '../../src/types';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';
import { WarningPresets } from '../../src/components/WarningPresets';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PayOutside } from '../../src/components/PayOutside';
import { config } from '../../src/lib/config';
import { LISTING_PRICE, productId } from '../../src/lib/plans';
import * as IAP from '../../src/lib/purchases';
import * as remote from '../../src/lib/remote';
import { backendEnabled } from '../../src/lib/supabase';
import { samePlaces } from '../../src/lib/samePlace';

// Owner (22 Dec 2026): the location categories (no cafés or restaurants).
const RENTAL_TYPES = ['Villa', 'Apartment', 'Rooftop', 'Garden', 'Heritage', 'Hotel', 'Chalet', 'Vineyard', 'Nature', 'Yacht'] as const satisfies readonly PlaceType[];
const ADDRESS_SHARE = ['Show exact location on map', 'Show approximate area only'] as const;

/** Arabic fields are typed right to left even when the app is in English. */
const rtlInput = { textAlign: 'right', writingDirection: 'rtl' } as const;

export default function ListLocation() {
  const { id, type: presetType } = useLocalSearchParams<{ id?: string; type?: string }>();
  const store = useStore();
  const existing = store.myLocations.find((l) => l.id === id);
  // Owner's rules (9 Dec 2026): each listing post costs $5 (one listing credit), used when it is sent for review.
  const qc = useQueryClient();
  // Owner (22 Dec 2026): posting a location is free ("bady shel prices an mahalet"); the old $5 box stays off.
  const needsCredit: boolean = false;
  const credits = useQuery({ queryKey: ['listing-credits'], queryFn: () => remote.fetchListingCredits(store.authUid!), enabled: needsCredit && !!store.authUid });
  const [buying, setBuying] = useState(false);
  const buyListing = async () => {
    setBuying(true);
    try {
      const offer = (await IAP.getOffers([productId.listing]))[productId.listing];
      if (!offer) return Alert.alert(t('pro_subscription.not_available'), t('pro_subscription.the_subscription_could_not_be'));
      const res = await IAP.buy(offer);
      if (res.ok) {
        Alert.alert(t('plans.thanks_title'), t('plans.listing_bought'));
        // The store tells our server a few seconds later.
        setTimeout(() => void qc.invalidateQueries({ queryKey: ['listing-credits'] }), 4000);
        setTimeout(() => void qc.invalidateQueries({ queryKey: ['listing-credits'] }), 15000);
      } else if (!res.cancelled) Alert.alert(t('pro_subscription.payment_not_completed'), res.error ?? '');
    } finally {
      setBuying(false);
    }
  };

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<PlaceType | null>(
    existing?.type ?? ((RENTAL_TYPES as readonly string[]).includes(presetType ?? '') ? (presetType as PlaceType) : null),
  );
  const [region, setRegion] = useState<Region | null>(existing?.region ?? null);
  const [images, setImages] = useState<string[]>(existing?.images.map((i) => i.url) ?? []);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [priceUnit, setPriceUnit] = useState<'hourly' | 'daily'>(existing?.price.kind === 'daily' ? 'daily' : 'hourly');
  const [amount, setAmount] = useState(existing && 'amount' in existing.price ? String(existing.price.amount) : '');
  const [minHours, setMinHours] = useState(String(existing?.minBookingHours ?? 2));
  const [maxPeople, setMaxPeople] = useState(String(existing?.maxPeople ?? 10));
  const [hours, setHours] = useState(existing?.hours ?? '');
  const [parking, setParking] = useState(existing?.parking ?? false);
  // Owner (22 Dec 2026): details and filters; the owner sets the prices.
  const [dayAmount, setDayAmount] = useState(existing?.priceDay ? String(existing.priceDay) : '');
  const [styles, setStyles] = useState<LocationStyle[]>(existing?.styles ?? []);
  const [environment, setEnvironment] = useState<LocationEnvironment | null>(existing?.environment ?? null);
  const [uses, setUses] = useState<LocationUse[]>(existing?.suitableFor ?? []);
  const [features, setFeatures] = useState<LocationFeature[]>(existing?.features ?? []);
  const [facilities, setFacilities] = useState(existing?.facilities ?? '');
  const [rules, setRules] = useState(existing?.rules ?? '');
  const [ar, setAr] = useState({
    name: existing?.nameAr ?? '',
    description: existing?.descriptionAr ?? '',
    rules: existing?.rulesAr ?? '',
    bestTime: existing?.bestTimeAr ?? '',
    permitNote: existing?.permitNoteAr ?? '',
    warning: existing?.warningAr ?? '',
  });
  const [visit, setVisit] = useState({ bestTime: existing?.bestTime ?? '', permitNote: existing?.permitNote ?? '', warning: existing?.warning ?? '' });
  const [crowd, setCrowd] = useState<Place['crowd'] | null>(existing?.crowd ?? null);
  const [commercial, setCommercial] = useState(existing?.allowsCommercial ?? true);
  const [video, setVideo] = useState(existing?.allowsVideo ?? true);
  const [crew, setCrew] = useState(existing?.allowsCrew ?? false);
  const [addressShare, setAddressShare] = useState<(typeof ADDRESS_SHARE)[number]>(
    existing?.exactLocationVisible ? ADDRESS_SHARE[0] : ADDRESS_SHARE[1],
  );

  const [pin, setPin] = useState<Coords | null>(existing?.coords ?? null);
  const [locating, setLocating] = useState(false);
  const useMyLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return Alert.alert(t('location_new.location_needed'), t('location_new.allow_location_access_to_pin'));
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      Alert.alert(t('location_new.location_unavailable'), t('location_new.we_could_not_read_your'));
    } finally {
      setLocating(false);
    }
  };

  const [contact, setContact] = useState({ whatsapp: whatsappInput(existing?.whatsapp), instagram: existing?.instagram ?? '' });
  const checked = checkContact(contact);
  const valid = name.trim() && type && region && images.length > 0 && !checked.errors.whatsapp && !checked.errors.instagram;

  const build = (status: Place['status']): Place => ({
    id: existing?.id ?? newId(),
    name: name.trim(),
    region: region!,
    type: type!,
    // Owner photos have no credit line; keep the stored thumbnails of photos already uploaded.
    images: images.map((url) => existing?.images.find((i) => i.url === url) ?? { url }),
    description: description.trim(),
    access: 'private',
    price: amount ? { kind: priceUnit, amount: Number(amount) } : { kind: 'ask' },
    hours: hours.trim() || undefined,
    parking: parking || features.includes('parking'),
    maxPeople: Number(maxPeople) || undefined,
    priceDay: priceUnit === 'hourly' && Number(dayAmount) > 0 ? Number(dayAmount) : undefined,
    styles,
    environment: environment ?? undefined,
    suitableFor: uses,
    features: parking && !features.includes('parking') ? [...features, 'parking'] : features,
    facilities: facilities.trim() || undefined,
    rules: rules.trim() || undefined,
    nameAr: ar.name.trim() || undefined,
    descriptionAr: ar.description.trim() || undefined,
    rulesAr: ar.rules.trim() || undefined,
    bestTime: visit.bestTime.trim() || undefined,
    permitNote: visit.permitNote.trim() || undefined,
    warning: visit.warning.trim() || undefined,
    crowd: crowd ?? undefined,
    bestTimeAr: ar.bestTime.trim() || undefined,
    permitNoteAr: ar.permitNote.trim() || undefined,
    warningAr: ar.warning.trim() || undefined,
    coords: pin ?? REGION_CENTERS[region!],
    exactLocationVisible: addressShare === ADDRESS_SHARE[0],
    isRental: true,
    ownerId: 'me',
    isNew: true,
    status,
    minBookingHours: Number(minHours) || undefined,
    allowsCommercial: commercial,
    allowsVideo: video,
    allowsCrew: crew,
    whatsapp: checked.whatsapp,
    instagram: checked.instagram,
  });

  return (
    <Screen edges={[]}>
      <Field label={t('location_new.name_of_the_place')} value={name} onChangeText={setName} placeholder={t('location_new.e_g_sunny_loft_in')} />
      {!existing ? <AlreadyListed name={name} pin={pin} /> : null}
      <Text style={[font.label, { marginBottom: 6 }]}>{t('location_new.type')}</Text>
      <ChipSelect options={RENTAL_TYPES} value={type} onChange={setType} />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('location_new.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />

      <Text style={[font.label, { marginBottom: 6 }]}>{t('location_new.photos')}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {images.map((u, i) => (
          <Pressable key={u + i} onLongPress={() => setImages(images.filter((_, j) => j !== i))}>
            <Photo uri={u} thumb style={{ width: 96, height: 96, borderRadius: radius.md }} />
          </Pressable>
        ))}
      </View>
      <Button title={t('location_new.add_photos')} icon="add" variant="secondary" style={{ marginTop: spacing.sm }} onPress={async () => setImages([...images, ...(await pickImages(true))])} />
      <Muted style={{ marginTop: 4, marginBottom: spacing.lg }}>{t('location_new.long_press_a_photo_to')}</Muted>

      <Field label={t('location_new.description')} value={description} onChangeText={setDescription} multiline placeholder={t('location_new.light_views_rooms_what_makes')} />

      <Section title={t('location_new.price')}>
        <Row style={{ marginBottom: spacing.sm }}>
          <Chip label={t('location_new.per_hour')} selected={priceUnit === 'hourly'} onPress={() => setPriceUnit('hourly')} />
          <Chip label={t('location_new.per_day')} selected={priceUnit === 'daily'} onPress={() => setPriceUnit('daily')} />
        </Row>
        <Field label={t('location_new.price_usd')} value={amount} onChangeText={setAmount} keyboardType="number-pad" hint={t('location_new.leave_empty_to_show_ask')} />
        {priceUnit === 'hourly' ? (
          <Field label={t('location_details.price_day')} value={dayAmount} onChangeText={setDayAmount} keyboardType="number-pad" hint={t('location_details.price_day_hint')} />
        ) : null}
        <Row>
          <View style={{ flex: 1 }}>
            <Field label={t('location_new.minimum_booking_hours')} value={minHours} onChangeText={setMinHours} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label={t('location_new.max_people')} value={maxPeople} onChangeText={setMaxPeople} keyboardType="number-pad" />
          </View>
        </Row>
        <Field label={t('location_new.available_hours')} value={hours} onChangeText={setHours} placeholder={t('location_new.e_g_09_00_19')} />
        <Toggle label={t('location_new.parking_available')} value={parking} onChange={setParking} />
      </Section>

      <Section title={t('location_details.title')}>
        <Text style={[font.label, { marginBottom: 6 }]}>{t('location_details.suitable_for')}</Text>
        <ChipSelect multi options={LOCATION_USES} value={uses} onChange={setUses} labelOf={(o) => t(`location_details.use_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.style')}</Text>
        <ChipSelect multi options={LOCATION_STYLES} value={styles} onChange={setStyles} labelOf={(o) => t(`location_details.style_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.environment')}</Text>
        <ChipSelect options={LOCATION_ENVIRONMENTS} value={environment} onChange={setEnvironment} labelOf={(o) => t(`location_details.env_${o}`)} />
        <Text style={[font.label, { marginTop: spacing.lg, marginBottom: 6 }]}>{t('location_details.features')}</Text>
        <ChipSelect multi options={LOCATION_FEATURES} value={features} onChange={setFeatures} labelOf={(o) => t(`location_details.feature_${o}`)} />
        <View style={{ height: spacing.lg }} />
        <Field label={t('location_details.facilities')} value={facilities} onChangeText={setFacilities} placeholder={t('location_details.facilities_hint')} maxLength={300} />
      </Section>

      <Section title={t('location_new.conditions')}>
        <Toggle label={t('location_new.commercial_shoots_allowed')} value={commercial} onChange={setCommercial} />
        <Toggle label={t('location_new.video_allowed')} value={video} onChange={setVideo} />
        <Toggle label={t('location_new.production_crews_allowed')} value={crew} onChange={setCrew} />
        <Field label={t('location_new.other_rules')} value={rules} onChangeText={setRules} multiline placeholder={t('location_new.e_g_no_smoke_bombs')} />
      </Section>

      <Section title={t('location_new.visitor_info')}>
        <Field label={t('place_id.best_time')} value={visit.bestTime} onChangeText={(v) => setVisit({ ...visit, bestTime: v })} placeholder={t('location_new.best_time_hint')} />
        <Muted style={{ marginBottom: 6 }}>{t('place_id.crowd')}</Muted>
        <ChipSelect
          options={['quiet', 'medium', 'busy'] as const}
          value={crowd ?? null}
          onChange={setCrowd}
          labelOf={(c) => t(`place_id.crowd_${c}`)}
        />
        <View style={{ height: spacing.lg }} />
        <Field label={t('place_id.permit')} value={visit.permitNote} onChangeText={(v) => setVisit({ ...visit, permitNote: v })} placeholder={t('location_new.permit_hint')} />
        <Field label={t('place_id.warning')} value={visit.warning} onChangeText={(v) => setVisit({ ...visit, warning: v })} multiline placeholder={t('location_new.warning_hint')} />
        <WarningPresets
          en={visit.warning}
          ar={ar.warning}
          onChange={(w, wAr) => {
            setVisit({ ...visit, warning: w });
            setAr({ ...ar, warning: wAr });
          }}
        />
      </Section>

      <Section title={t('location_new.arabic_version')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('location_new.arabic_version_hint')}</Muted>
        <Field label={t('location_new.name_ar')} value={ar.name} onChangeText={(v) => setAr({ ...ar, name: v })} style={rtlInput} />
        <Field label={t('location_new.description_ar')} value={ar.description} onChangeText={(v) => setAr({ ...ar, description: v })} multiline style={rtlInput} />
        <Field label={t('location_new.rules_ar')} value={ar.rules} onChangeText={(v) => setAr({ ...ar, rules: v })} multiline style={rtlInput} />
        <Field label={t('location_new.best_time_ar')} value={ar.bestTime} onChangeText={(v) => setAr({ ...ar, bestTime: v })} style={rtlInput} />
        <Field label={t('location_new.permit_ar')} value={ar.permitNote} onChangeText={(v) => setAr({ ...ar, permitNote: v })} style={rtlInput} />
        <Field label={t('location_new.warning_ar')} value={ar.warning} onChangeText={(v) => setAr({ ...ar, warning: v })} multiline style={rtlInput} />
      </Section>

      <Section title={t('location_new.contact')}>
        <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      </Section>

      <Section title={t('location_new.map_pin')}>
        <Muted style={{ marginBottom: spacing.sm }}>
          {pin
            ? t('location_new.pinned_at', { value: pin.latitude.toFixed(4), value2: pin.longitude.toFixed(4) })
            : t('location_new.stand_at_the_place_and')}
        </Muted>
        <Button title={locating ? t('location_new.finding_you') : pin ? t('location_new.update_pin_to_my_location') : t('location_new.use_my_current_location')} icon="locate-outline" variant="secondary" disabled={locating} onPress={useMyLocation} />
      </Section>

      <Section title={t('location_new.address_privacy')}>
        <ChipSelect options={ADDRESS_SHARE} value={addressShare} onChange={(v: (typeof ADDRESS_SHARE)[number] | null) => v && setAddressShare(v)} allowNone={false} />
        <Muted style={{ marginTop: spacing.sm }}>
          {t('location_new.with_approximate_area_other_people')}</Muted>
      </Section>

      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        {needsCredit ? (
          <View style={{ padding: spacing.lg, backgroundColor: colors.surface, borderRadius: radius.md }}>
            <Text style={font.h3}>{t('plans.listing_title', { price: LISTING_PRICE })}</Text>
            <Muted style={{ marginTop: spacing.xs }}>
              {credits.data ? t('plans.listing_credits_left', { count: credits.data }) : t('plans.listing_text', { price: LISTING_PRICE })}
            </Muted>
            {!credits.data ? (
              config.subscriptionsEnabled && IAP.purchasesEnabled ? (
                <Button title={buying ? t('pro_subscription.opening_store') : t('plans.buy_listing', { price: LISTING_PRICE })} icon="cart-outline" style={{ marginTop: spacing.md }} disabled={buying} onPress={buyListing} />
              ) : (
                <PayOutside what={t('plans.what_listing', { price: LISTING_PRICE })} />
              )
            ) : null}
          </View>
        ) : null}
        <Button
          title={t('location_new.save_draft')}
          variant="secondary"
          disabled={!valid}
          onPress={() => {
            store.saveLocation(build(existing?.status === 'live' ? 'live' : 'draft'));
            router.replace('/location/mine');
          }}
        />
        {existing?.status !== 'live' ? (
          <Button
            title={t('location_new.submit_for_review')}
            disabled={!valid || (needsCredit && !credits.data)}
            onPress={() => {
              store.saveLocation(build('under_review'));
              Alert.alert(t('location_new.submitted'), t('location_new.once_approved_your_place_will'));
              router.replace('/location/mine');
            }}
          />
        ) : null}
        {!valid ? <Muted>{t('location_new.add_a_name_type_region')}</Muted> : null}
        <Text style={[font.small, { color: colors.textMuted }]}> </Text>
      </View>
    </Screen>
  );
}

/**
 * Owner (12 Dec 2026): the place may already be on SnapSpotter (we listed it). Then the owner claims
 * that listing, so it becomes theirs, instead of adding a second copy.
 */
function AlreadyListed({ name, pin }: { name: string; pin: Coords | null }) {
  const store = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const matches = name.trim().length >= 3 || pin ? samePlaces(name, pin, store.places) : [];
  if (!matches.length) return null;
  const claim = async (id: string) => {
    setBusy(id);
    try {
      const code = await remote.claimCodeForPage('place', id);
      router.push(`/claim/${code}`);
    } catch (e) {
      Alert.alert(t('already_listed.title'), /NOT_CLAIMABLE/.test(String((e as Error)?.message)) ? t('already_listed.owned') : (e as Error)?.message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <View style={{ borderWidth: 1, borderColor: colors.gold, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm, marginBottom: spacing.md }}>
      <Text style={font.h3}>{t('already_listed.title')}</Text>
      <Muted>{t('already_listed.text')}</Muted>
      {matches.map((p) => (
        <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Pressable style={{ flex: 1 }} onPress={() => router.push(`/place/${p.id}`)} accessibilityRole="link">
            <Text style={[font.body, { fontWeight: '600' }]}>{p.name}</Text>
            <Muted>{tOpt(p.region)}</Muted>
          </Pressable>
          <Button small variant="secondary" icon="key-outline" title={t('already_listed.claim')} loading={busy === p.id} onPress={() => claim(p.id)} />
        </View>
      ))}
    </View>
  );
}
