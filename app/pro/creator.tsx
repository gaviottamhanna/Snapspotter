import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { Avatar, Button, ChipSelect, Field, Muted, Screen, Section, Toggle } from '../../src/components/ui';
import { pickImages } from '../../src/pickImages';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { CONTENT_TYPES, REGIONS, type ContentType, type Region } from '../../src/types';

export default function CreatorSetup() {
  const store = useStore();
  const c = store.creator;
  const [avatar, setAvatar] = useState(c?.avatar);
  const [region, setRegion] = useState<Region | null>(c?.region ?? null);
  const [contentTypes, setTypes] = useState<ContentType[]>(c?.contentTypes ?? []);
  const [instagram, setInstagram] = useState(c?.instagram ?? '');
  const [tiktok, setTiktok] = useState(c?.tiktok ?? '');
  const [bio, setBio] = useState(c?.bio ?? '');
  const [samples, setSamples] = useState<string[]>(c?.samples ?? []);
  const [openToCollab, setOpen] = useState(c?.openToCollab ?? true);
  const [whatsapp, setWhatsapp] = useState(whatsappInput(c?.whatsapp));
  const checked = checkContact({ whatsapp, instagram });
  const contactOk = !checked.errors.whatsapp && !checked.errors.instagram;

  const ready = !!region && contentTypes.length > 0 && (!!checked.instagram || !!tiktok.trim()) && contactOk;

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.lg }}>
        Your Creator page is free. Photographers and studios can find you and invite you to collaborate.
      </Muted>
      <Pressable
        onPress={async () => {
          const [uri] = await pickImages(false);
          if (uri) setAvatar(uri);
        }}
        style={{ alignItems: 'center', marginBottom: spacing.lg }}
      >
        <Avatar uri={avatar} size={96} />
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{avatar ? 'Change photo' : 'Add your photo'}</Text>
      </Pressable>

      <Text style={[font.label, { marginBottom: 6 }]}>Your region</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>Content type</Text>
      <ChipSelect options={CONTENT_TYPES} value={contentTypes} onChange={setTypes} multi />
      <View style={{ height: spacing.lg }} />

      <ContactFields
        value={{ whatsapp, instagram }}
        onChange={(v) => {
          setWhatsapp(v.whatsapp);
          setInstagram(v.instagram);
        }}
        errors={checked.errors}
      />
      <Field label="TikTok" value={tiktok} onChangeText={setTiktok} autoCapitalize="none" placeholder="@yourhandle" />
      <Field label="About you" value={bio} onChangeText={setBio} multiline placeholder="Audience, style, brands you've worked with" />

      <Section title="Examples of your work">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {samples.map((u, i) => (
            <Pressable key={u + i} onLongPress={() => setSamples(samples.filter((_, j) => j !== i))}>
              <Image source={{ uri: u }} style={{ width: 96, height: 120, borderRadius: radius.md }} />
            </Pressable>
          ))}
        </View>
        <Button
          title="Add examples"
          icon="add"
          variant="secondary"
          style={{ marginTop: spacing.sm }}
          onPress={async () => setSamples([...samples, ...(await pickImages(true))])}
        />
        <Muted style={{ marginTop: 4 }}>Long-press an example to remove it.</Muted>
      </Section>

      <Toggle label="Open to collaborations" hint="Show my page in Find Creators." value={openToCollab} onChange={setOpen} />

      <Button
        title="Save Creator page"
        disabled={!ready}
        style={{ marginTop: spacing.lg }}
        onPress={() => {
          store.saveCreator({ avatar, region, contentTypes, instagram: checked.instagram ?? '', whatsapp: checked.whatsapp, tiktok, bio, samples, openToCollab });
          Alert.alert('Saved', openToCollab ? 'Your Creator page is visible for collaborations.' : 'Your Creator page is saved.', [
            { text: 'View page', onPress: () => openToCollab && router.push(`/creator/${MY_CREATOR_ID}`) },
            { text: 'OK' },
          ]);
        }}
      />
      {!ready ? <Muted style={{ marginTop: spacing.sm }}>Add your region, a content type and Instagram or TikTok (and check the WhatsApp number).</Muted> : null}
    </Screen>
  );
}
