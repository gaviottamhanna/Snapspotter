import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { BillingIssueBanner, ProStatusBanner } from '../../src/components/ProStatusBanner';
import { Button, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import { BASIC_PHOTO_LIMIT, MY_STUDIO_ID, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { font, spacing } from '../../src/theme';
import { REGIONS, type Region } from '../../src/types';

export default function CreateStudioProfile() {
  const store = useStore();
  const s = store.studio;
  const [name, setName] = useState(s?.name ?? '');
  const [address, setAddress] = useState(s?.address ?? '');
  const [region, setRegion] = useState<Region | null>(s?.region ?? null);
  const [equipment, setEquipment] = useState(s?.equipment ?? '');
  const [backdrops, setBackdrops] = useState(s?.backdrops ?? '');
  const [hours, setHours] = useState(s?.hours ?? '');
  const [offersRental, setOffersRental] = useState(s?.offersRental ?? true);
  const [offersSessions, setOffersSessions] = useState(s?.offersSessions ?? false);
  const [rentalPricePerHour, setRental] = useState(s?.rentalPricePerHour ?? '');
  const [sessionPrice, setSession] = useState(s?.sessionPrice ?? '');
  const [linkPhotographer, setLink] = useState(s?.linkPhotographer ?? !!store.photographer);
  const [contact, setContact] = useState({ whatsapp: whatsappInput(s?.whatsapp), instagram: s?.instagram ?? '' });
  const checked = checkContact(contact);

  const save = () =>
    store.saveStudio({ name, address, region, equipment, backdrops, hours, offersRental, offersSessions, rentalPricePerHour, sessionPrice, linkPhotographer, whatsapp: checked.whatsapp, instagram: checked.instagram });

  const missing = [
    !name.trim() && 'studio name',
    !region && 'region',
    !address.trim() && 'address',
    !offersRental && !offersSessions && 'at least one service',
    (!s || publishedCount(s) === 0) && 'at least one published photo',
    !!(checked.errors.whatsapp || checked.errors.instagram) && 'a valid WhatsApp number / Instagram username',
  ].filter(Boolean) as string[];

  return (
    <Screen edges={[]}>
      <BillingIssueBanner visible={store.billingIssue.studio} />
      {s ? <ProStatusBanner status={s.status} /> : null}
      <Field label="Studio name" value={name} onChangeText={setName} placeholder="e.g. Gaviotta Studios" />
      <Field label="Address" value={address} onChangeText={setAddress} placeholder="Street, area" />
      <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      <Text style={[font.label, { marginBottom: 6 }]}>Region</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />
      <Field label="Equipment" value={equipment} onChangeText={setEquipment} placeholder="Profoto B10, softboxes, fog machine" hint="Separate with commas." />
      <Field label="Backdrops" value={backdrops} onChangeText={setBackdrops} placeholder="White cyclorama, black, sand" hint="Separate with commas." />
      <Field label="Working hours" value={hours} onChangeText={setHours} placeholder="Mon–Sat 09:00 – 21:00" />

      <Section title="Services">
        <Toggle label="Space rental" hint="Clients rent the studio for their own shoot." value={offersRental} onChange={setOffersRental} />
        {offersRental && <Field label="Rental price per hour (USD)" value={rentalPricePerHour} onChangeText={setRental} keyboardType="number-pad" hint="Leave empty for Ask for price." />}
        <Toggle label="Photography sessions" hint="Your team photographs the client." value={offersSessions} onChange={setOffersSessions} />
        {offersSessions && <Field label="Session price from (USD)" value={sessionPrice} onChangeText={setSession} keyboardType="number-pad" hint="Leave empty for Ask for price." />}
        {store.photographer ? (
          <Toggle label="Link my photographer portfolio" hint={`Shows a link to ${store.photographer.displayName}'s page.`} value={linkPhotographer} onChange={setLink} />
        ) : null}
      </Section>

      <Section title="Studio photos">
        <Muted>
          {s ? `${publishedCount(s)} of ${photoLimit(s)} photos published.` : `Your Basic page includes up to ${BASIC_PHOTO_LIMIT} published photos.`} Show the
          space, backdrops, lighting and equipment.
        </Muted>
        <Button
          title="Manage photos"
          icon="images-outline"
          variant="secondary"
          style={{ marginTop: spacing.sm }}
          onPress={() => {
            save();
            router.push({ pathname: '/pro/portfolio', params: { kind: 'studio' } });
          }}
        />
      </Section>

      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <Row>
          <Button
            title="Save draft"
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              save();
              Alert.alert('Saved', 'Your draft is saved.');
            }}
          />
          <Button
            title="Preview"
            variant="secondary"
            icon="eye-outline"
            style={{ flex: 1 }}
            onPress={() => {
              save();
              router.push(`/studio/${MY_STUDIO_ID}`);
            }}
          />
        </Row>
        {s?.status !== 'published' ? (
          <Button
            title={s?.status === 'under_review' ? 'Submitted for review' : 'Submit for review'}
            disabled={missing.length > 0 || s?.status === 'under_review'}
            onPress={() => {
              save();
              store.submitForReview('studio');
              Alert.alert('Submitted', 'We will review your studio page and notify you when it is live.');
            }}
          />
        ) : (
          <Button
            title="Save changes"
            onPress={() => {
              save();
              router.back();
            }}
          />
        )}
        {missing.length && s?.status !== 'published' ? <Muted>To submit, add: {missing.join(', ')}.</Muted> : null}
      </View>
    </Screen>
  );
}
