import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { Button, Chip, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import * as Location from 'expo-location';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { REGION_CENTERS } from '../../src/data/mock';
import { newId } from '../../src/lib/ids';
import { pickImages } from '../../src/pickImages';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, type Coords, type Place, type PlaceType, type Region } from '../../src/types';

const RENTAL_TYPES = ['Villa', 'Apartment', 'Yacht', 'Rooftop', 'Café', 'Nature', 'Heritage'] as const satisfies readonly PlaceType[];
const ADDRESS_SHARE = ['Show exact location on map', 'Show approximate area only'] as const;

export default function ListLocation() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const store = useStore();
  const existing = store.myLocations.find((l) => l.id === id);

  const [name, setName] = useState(existing?.name ?? '');
  const [type, setType] = useState<PlaceType | null>(existing?.type ?? null);
  const [region, setRegion] = useState<Region | null>(existing?.region ?? null);
  const [images, setImages] = useState<string[]>(existing?.images ?? []);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [priceUnit, setPriceUnit] = useState<'hourly' | 'daily'>(existing?.price.kind === 'daily' ? 'daily' : 'hourly');
  const [amount, setAmount] = useState(existing && 'amount' in existing.price ? String(existing.price.amount) : '');
  const [minHours, setMinHours] = useState(String(existing?.minBookingHours ?? 2));
  const [maxPeople, setMaxPeople] = useState(String(existing?.maxPeople ?? 10));
  const [hours, setHours] = useState(existing?.hours ?? '');
  const [parking, setParking] = useState(existing?.parking ?? false);
  const [rules, setRules] = useState(existing?.rules ?? '');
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
      if (!perm.granted) return Alert.alert('Location needed', 'Allow location access to pin your place, or stand at the place and try again.');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      Alert.alert('Location unavailable', 'We could not read your location. Try again outside or with a better signal.');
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
    images,
    description: description.trim(),
    access: 'private',
    price: amount ? { kind: priceUnit, amount: Number(amount) } : { kind: 'ask' },
    hours: hours.trim() || undefined,
    parking,
    maxPeople: Number(maxPeople) || undefined,
    rules: rules.trim() || undefined,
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
      <Field label="Name of the place" value={name} onChangeText={setName} placeholder="e.g. Sunny loft in Achrafieh" />
      <Text style={[font.label, { marginBottom: 6 }]}>Type</Text>
      <ChipSelect options={RENTAL_TYPES} value={type} onChange={setType} />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>Region</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />

      <Text style={[font.label, { marginBottom: 6 }]}>Photos</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {images.map((u, i) => (
          <Pressable key={u + i} onLongPress={() => setImages(images.filter((_, j) => j !== i))}>
            <Image source={{ uri: u }} style={{ width: 96, height: 96, borderRadius: radius.md }} />
          </Pressable>
        ))}
      </View>
      <Button title="Add photos" icon="add" variant="secondary" style={{ marginTop: spacing.sm }} onPress={async () => setImages([...images, ...(await pickImages(true))])} />
      <Muted style={{ marginTop: 4, marginBottom: spacing.lg }}>Long-press a photo to remove it.</Muted>

      <Field label="Description" value={description} onChangeText={setDescription} multiline placeholder="Light, views, rooms, what makes it special" />

      <Section title="Price">
        <Row style={{ marginBottom: spacing.sm }}>
          <Chip label="Per hour" selected={priceUnit === 'hourly'} onPress={() => setPriceUnit('hourly')} />
          <Chip label="Per day" selected={priceUnit === 'daily'} onPress={() => setPriceUnit('daily')} />
        </Row>
        <Field label="Price (USD)" value={amount} onChangeText={setAmount} keyboardType="number-pad" hint="Leave empty to show Ask for price." />
        <Row>
          <View style={{ flex: 1 }}>
            <Field label="Minimum booking (hours)" value={minHours} onChangeText={setMinHours} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Max people" value={maxPeople} onChangeText={setMaxPeople} keyboardType="number-pad" />
          </View>
        </Row>
        <Field label="Available hours" value={hours} onChangeText={setHours} placeholder="e.g. 09:00 – 19:00" />
        <Toggle label="Parking available" value={parking} onChange={setParking} />
      </Section>

      <Section title="Conditions">
        <Toggle label="Commercial shoots allowed" value={commercial} onChange={setCommercial} />
        <Toggle label="Video allowed" value={video} onChange={setVideo} />
        <Toggle label="Production crews allowed" value={crew} onChange={setCrew} />
        <Field label="Other rules" value={rules} onChangeText={setRules} multiline placeholder="e.g. No smoke bombs, shoes off inside" />
      </Section>

      <Section title="Contact">
        <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      </Section>

      <Section title="Map pin">
        <Muted style={{ marginBottom: spacing.sm }}>
          {pin
            ? `Pinned at ${pin.latitude.toFixed(4)}, ${pin.longitude.toFixed(4)}.`
            : 'Stand at the place and tap below so clients find it. Without a pin we use the centre of the region.'}
        </Muted>
        <Button title={locating ? 'Finding you…' : pin ? 'Update pin to my location' : 'Use my current location'} icon="locate-outline" variant="secondary" disabled={locating} onPress={useMyLocation} />
      </Section>

      <Section title="Address privacy">
        <ChipSelect options={ADDRESS_SHARE} value={addressShare} onChange={(v: (typeof ADDRESS_SHARE)[number] | null) => v && setAddressShare(v)} allowNone={false} />
        <Muted style={{ marginTop: spacing.sm }}>
          With approximate area, other people only see a spot within about 1 km on the map (our server never sends them the exact pin). They get the
          exact address after you accept their request.
        </Muted>
      </Section>

      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <Button
          title="Save draft"
          variant="secondary"
          disabled={!valid}
          onPress={() => {
            store.saveLocation(build(existing?.status === 'live' ? 'live' : 'draft'));
            router.replace('/location/mine');
          }}
        />
        {existing?.status !== 'live' ? (
          <Button
            title="Submit for review"
            disabled={!valid}
            onPress={() => {
              store.saveLocation(build('under_review'));
              Alert.alert('Submitted', 'Once approved, your place will appear in Places and on the Map.');
              router.replace('/location/mine');
            }}
          />
        ) : null}
        {!valid ? <Muted>Add a name, type, region and at least one photo, and check the contact details.</Muted> : null}
        <Text style={[font.small, { color: colors.textMuted }]}> </Text>
      </View>
    </Screen>
  );
}
