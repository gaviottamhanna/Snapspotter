import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { Avatar, Button, ChipSelect, Field, Muted, Screen, Section, Toggle } from '../../src/components/ui';
import { pickImages } from '../../src/pickImages';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { CONTENT_TYPES, REGIONS, type ContentType, type Region } from '../../src/types';
import { Photo } from '../../src/components/Photo';
import { BlueTickCard } from '../../src/components/BlueTick';
import { t } from '../../src/i18n';
import { MAX_CREATOR_PHOTOS, MIN_CREATOR_PHOTOS, parseCount } from '../../src/lib/followers';

export default function CreatorSetup() {
  const store = useStore();
  const c = store.creator;
  const [avatar, setAvatar] = useState(c?.avatar);
  const [region, setRegion] = useState<Region | null>(c?.region ?? null);
  const [contentTypes, setTypes] = useState<ContentType[]>(c?.contentTypes ?? []);
  const [instagram, setInstagram] = useState(c?.instagram ?? '');
  const [tiktok, setTiktok] = useState(c?.tiktok ?? '');
  // Owner (30 Dec 2026): followers, as the influencer states them.
  const [igFollowers, setIgFollowers] = useState(c?.instagramFollowers != null ? String(c.instagramFollowers) : '');
  const [ttFollowers, setTtFollowers] = useState(c?.tiktokFollowers != null ? String(c.tiktokFollowers) : '');
  const [bio, setBio] = useState(c?.bio ?? '');
  const [samples, setSamples] = useState<string[]>(c?.samples ?? []);
  const [openToCollab, setOpen] = useState(c?.openToCollab ?? true);
  const [whatsapp, setWhatsapp] = useState(whatsappInput(c?.whatsapp));
  const checked = checkContact({ whatsapp, instagram });
  const contactOk = !checked.errors.whatsapp && !checked.errors.instagram;

  const igCount = parseCount(igFollowers);
  const ttCount = parseCount(ttFollowers);
  const followersOk = (!checked.instagram || igCount != null) && (!tiktok.trim() || ttCount != null);
  // Owner (30 Dec 2026): photos are needed, like on model pages.
  const photosOk = samples.length >= MIN_CREATOR_PHOTOS;
  const ready = !!region && contentTypes.length > 0 && (!!checked.instagram || !!tiktok.trim()) && contactOk && followersOk && photosOk;

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.lg }}>
        {t('pro_creator.your_creator_page_is_free')}</Muted>
      {store.creator ? <BlueTickCard /> : null}
      <Pressable
        onPress={async () => {
          const [uri] = await pickImages(false);
          if (uri) setAvatar(uri);
        }}
        style={{ alignItems: 'center', marginBottom: spacing.lg }}
      >
        <Avatar uri={avatar} size={96} />
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{avatar ? t('pro_creator.change_photo') : t('pro_creator.add_your_photo')}</Text>
      </Pressable>

      <Text style={[font.label, { marginBottom: 6 }]}>{t('pro_creator.your_region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('pro_creator.content_type')}</Text>
      <ChipSelect options={CONTENT_TYPES} value={contentTypes} onChange={setTypes} multi />
      <View style={{ height: spacing.lg }} />

      <ContactFields
        value={{ whatsapp, instagram }}
        onChange={(v) => {
          setWhatsapp(v.whatsapp);
          setInstagram(v.instagram);
        }}
        errors={checked.errors}
        hideWhatsapp
      />
      <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.lg }}>{t('pro_creator.number_private')}</Muted>
      {checked.instagram ? (
        <Field label={t('pro_creator.instagram_followers')} value={igFollowers} onChangeText={setIgFollowers} keyboardType="numbers-and-punctuation" placeholder="12500" />
      ) : null}
      <Field label={t('pro_creator.tiktok')} value={tiktok} onChangeText={setTiktok} autoCapitalize="none" placeholder="@yourhandle" />
      {tiktok.trim() ? (
        <Field label={t('pro_creator.tiktok_followers')} value={ttFollowers} onChangeText={setTtFollowers} keyboardType="numbers-and-punctuation" placeholder="12500" />
      ) : null}
      <Field label={t('pro_creator.about_you')} value={bio} onChangeText={setBio} multiline placeholder={t('pro_creator.audience_style_brands_you_ve')} />

      <Section title={t('pro_creator.examples_of_your_work')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {samples.map((u, i) => (
            <Pressable key={u + i} onLongPress={() => setSamples(samples.filter((_, j) => j !== i))}>
              <Photo uri={u} thumb style={{ width: 96, height: 120, borderRadius: radius.md }} />
            </Pressable>
          ))}
        </View>
        <Button
          title={t('pro_creator.add_examples')}
          icon="add"
          variant="secondary"
          style={{ marginTop: spacing.sm }}
          onPress={async () => setSamples([...samples, ...(await pickImages(true))].slice(0, MAX_CREATOR_PHOTOS))}
        />
        <Muted style={{ marginTop: 4 }}>{t('pro_creator.photos_needed', { min: MIN_CREATOR_PHOTOS, max: MAX_CREATOR_PHOTOS })} {t('pro_creator.long_press_an_example_to')}</Muted>
      </Section>

      <Toggle label={t('pro_creator.open_to_collaborations')} hint={t('pro_creator.show_my_page_in_find')} value={openToCollab} onChange={setOpen} />

      <Button
        title={t('pro_creator.save_creator_page')}
        disabled={!ready}
        style={{ marginTop: spacing.lg }}
        onPress={() => {
          store.saveCreator({
            avatar, region, contentTypes, instagram: checked.instagram ?? '', whatsapp: checked.whatsapp, tiktok, bio, samples, openToCollab,
            instagramFollowers: checked.instagram ? igCount ?? undefined : undefined,
            tiktokFollowers: tiktok.trim() ? ttCount ?? undefined : undefined,
          });
          Alert.alert(t('pro_creator.saved'), openToCollab ? t('pro_creator.your_creator_page_is_visible') : t('pro_creator.your_creator_page_is_saved'), [
            { text: t('pro_creator.view_page'), onPress: () => openToCollab && router.push(`/creator/${MY_CREATOR_ID}`) },
            { text: t('pro_creator.ok') },
          ]);
        }}
      />
      {!ready ? <Muted style={{ marginTop: spacing.sm }}>{t('pro_creator.add_your_region_a_content')}</Muted> : null}
    </Screen>
  );
}
