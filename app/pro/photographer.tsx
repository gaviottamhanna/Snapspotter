import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { BillingIssueBanner, ProStatusBanner } from '../../src/components/ProStatusBanner';
import { Avatar, Button, Card, ChipSelect, Field, Muted, Row, Screen, Section } from '../../src/components/ui';
import { pickImages } from '../../src/pickImages';
import { BASIC_PHOTO_LIMIT, MY_PHOTOGRAPHER_ID, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { REGIONS, SPECIALTIES, type Package, type Region, type Specialty } from '../../src/types';

export default function CreatePhotographerProfile() {
  const store = useStore();
  const p = store.photographer;
  const [displayName, setDisplayName] = useState(p?.displayName ?? store.user?.fullName ?? '');
  const [avatar, setAvatar] = useState(p?.avatar);
  const [bio, setBio] = useState(p?.bio ?? '');
  const [regions, setRegions] = useState<Region[]>(p?.regions ?? []);
  const [specialties, setSpecialties] = useState<Specialty[]>(p?.specialties ?? []);
  const [startingPrice, setStartingPrice] = useState(p?.startingPrice ?? '');
  const [packages, setPackages] = useState<Package[]>(p?.packages ?? []);
  const [pkg, setPkg] = useState({ name: '', price: '', duration: '', includes: '' });
  const [contact, setContact] = useState({ whatsapp: whatsappInput(p?.whatsapp), instagram: p?.instagram ?? '' });
  const checked = checkContact(contact);

  const save = () => store.savePhotographer({ displayName, avatar, bio, regions, specialties, startingPrice, packages, whatsapp: checked.whatsapp, instagram: checked.instagram });

  const missing = [
    !displayName.trim() && 'professional name',
    regions.length === 0 && 'at least one region',
    specialties.length === 0 && 'at least one specialty',
    (!p || publishedCount(p) === 0) && 'at least one published photo',
    !!(checked.errors.whatsapp || checked.errors.instagram) && 'a valid WhatsApp number / Instagram username',
  ].filter(Boolean) as string[];

  return (
    <Screen edges={[]}>
      <BillingIssueBanner visible={store.billingIssue.photographer} />
      {p ? <ProStatusBanner status={p.status} /> : null}

      <Pressable
        onPress={async () => {
          const [uri] = await pickImages(false);
          if (uri) setAvatar(uri);
        }}
        style={{ alignItems: 'center', marginBottom: spacing.lg }}
      >
        <Avatar uri={avatar} size={96} />
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{avatar ? 'Change photo' : 'Add profile photo'}</Text>
      </Pressable>

      <Field label="Professional name" value={displayName} onChangeText={setDisplayName} placeholder="e.g. Gaviotta" />
      <Field label="About you" value={bio} onChangeText={setBio} multiline placeholder="Your style, experience and what clients can expect." />

      <ContactFields value={contact} onChange={setContact} errors={checked.errors} />

      <Text style={[font.label, { marginBottom: 6 }]}>Regions you cover</Text>
      <ChipSelect options={REGIONS} value={regions} onChange={setRegions} multi />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>Specialties</Text>
      <ChipSelect options={SPECIALTIES} value={specialties} onChange={setSpecialties} multi />
      <View style={{ height: spacing.lg }} />

      <Field
        label="Starting price in USD (optional)"
        value={startingPrice}
        onChangeText={setStartingPrice}
        keyboardType="number-pad"
        hint='Leave empty to show "Ask for quote".'
      />

      <Section title="Packages (optional)">
        {packages.map((x, i) => (
          <Card key={i} style={{ marginBottom: spacing.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={font.h3}>{x.name}</Text>
              <Text style={font.h3}>${x.price}</Text>
            </Row>
            <Muted>
              {x.duration} · {x.includes}
            </Muted>
            <Button title="Remove" variant="ghost" small onPress={() => setPackages(packages.filter((_, j) => j !== i))} />
          </Card>
        ))}
        <Card>
          <Field label="Package name" value={pkg.name} onChangeText={(t) => setPkg({ ...pkg, name: t })} placeholder="e.g. Mini session" />
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Price ($)" value={pkg.price} keyboardType="number-pad" onChangeText={(t) => setPkg({ ...pkg, price: t })} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Duration" value={pkg.duration} onChangeText={(t) => setPkg({ ...pkg, duration: t })} placeholder="1 hour" />
            </View>
          </Row>
          <Field label="Client receives" value={pkg.includes} onChangeText={(t) => setPkg({ ...pkg, includes: t })} placeholder="20 edited photos" />
          <Button
            title="Add package"
            variant="secondary"
            icon="add"
            disabled={!pkg.name || !Number(pkg.price)}
            onPress={() => {
              setPackages([...packages, { ...pkg, price: Number(pkg.price) }]);
              setPkg({ name: '', price: '', duration: '', includes: '' });
            }}
          />
        </Card>
      </Section>

      <Section title="Portfolio photos">
        <Muted>
          {p ? `${publishedCount(p)} of ${photoLimit(p)} photos published.` : `Your Basic page includes up to ${BASIC_PHOTO_LIMIT} published photos.`}
        </Muted>
        <Button
          title="Manage photos"
          icon="images-outline"
          variant="secondary"
          style={{ marginTop: spacing.sm }}
          onPress={() => {
            save();
            router.push({ pathname: '/pro/portfolio', params: { kind: 'photographer' } });
          }}
        />
      </Section>

      <View style={{ gap: spacing.sm, marginTop: spacing.xl }}>
        <Button
          title="Save draft"
          variant="secondary"
          onPress={() => {
            save();
            Alert.alert('Saved', 'Your draft is saved.');
          }}
        />
        <Button
          title="Preview"
          variant="secondary"
          icon="eye-outline"
          onPress={() => {
            save();
            router.push({ pathname: '/photographer/[id]', params: { id: MY_PHOTOGRAPHER_ID, preview: '1' } });
          }}
        />
        {p?.status !== 'published' ? (
          <Button
            title={p?.status === 'under_review' ? 'Submitted for review' : 'Submit for review'}
            disabled={missing.length > 0 || p?.status === 'under_review'}
            onPress={() => {
              save();
              store.submitForReview('photographer');
              Alert.alert('Submitted', 'We will review your page and notify you when it is live.');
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
        {missing.length && p?.status !== 'published' ? <Muted>To submit, add: {missing.join(', ')}.</Muted> : null}
      </View>
    </Screen>
  );
}
