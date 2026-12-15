import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { CodePartnerEditor } from '../../src/components/CodePartner';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { BillingIssueBanner, ProStatusBanner } from '../../src/components/ProStatusBanner';
import { Avatar, Button, Card, ChipSelect, Field, Muted, Row, Screen, Section } from '../../src/components/ui';
import { pickImages } from '../../src/pickImages';
import { BASIC_PHOTO_LIMIT, MY_PHOTOGRAPHER_ID, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { colors, font, spacing } from '../../src/theme';
import { REGIONS, SPECIALTIES, type Package, type PhotographerCategory, type Region, type Specialty } from '../../src/types';
import { t } from '../../src/i18n';
import { MapLocationEditor, mapsLinkError, type MapLocationValue } from '../../src/components/MapLocation';

export default function CreatePhotographerProfile() {
  const store = useStore();
  const p = store.photographer;
  const [displayName, setDisplayName] = useState(p?.displayName ?? store.user?.fullName ?? '');
  const [avatar, setAvatar] = useState(p?.avatar);
  const [bio, setBio] = useState(p?.bio ?? '');
  const wanted = useLocalSearchParams<{ category?: string }>().category;
  const [category, setCategory] = useState<PhotographerCategory>(p?.category ?? (wanted === 'filmmaking' ? 'filmmaking' : 'photography'));
  const [videos, setVideos] = useState((p?.videoLinks ?? []).join('\n'));
  const videoLinks = videos.split(/\s+/).map((v) => v.trim()).filter(Boolean);
  const badVideo = videoLinks.some((v) => !/^https:\/\/\S+$/.test(v)) || videoLinks.length > 6;
  const [regions, setRegions] = useState<Region[]>(p?.regions ?? []);
  const [specialties, setSpecialties] = useState<Specialty[]>(p?.specialties ?? []);
  const [startingPrice, setStartingPrice] = useState(p?.startingPrice ?? '');
  const [packages, setPackages] = useState<Package[]>(p?.packages ?? []);
  const [pkg, setPkg] = useState({ name: '', price: '', duration: '', includes: '' });
  const [contact, setContact] = useState({ whatsapp: whatsappInput(p?.whatsapp), instagram: p?.instagram ?? '' });
  const checked = checkContact(contact);
  const [loc, setLoc] = useState<MapLocationValue>({ mapsUrl: p?.mapsUrl ?? '', pin: p?.pin ?? null });
  const mapsError = mapsLinkError(loc);

  const save = () => store.savePhotographer({ displayName, avatar, bio, category, videoLinks: category === 'filmmaking' && !badVideo ? videoLinks : category === 'filmmaking' ? p?.videoLinks ?? [] : [], regions, specialties, startingPrice, packages, whatsapp: checked.whatsapp, instagram: checked.instagram, mapsUrl: mapsError ? p?.mapsUrl : loc.mapsUrl.trim() || undefined, pin: loc.pin });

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
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{avatar ? t('pro_photographer.change_photo') : t('pro_photographer.add_profile_photo')}</Text>
      </Pressable>

      {/* Owner (13 Dec 2026): film makers have their own section in Book a Shoot. */}
      <Text style={[font.label, { marginBottom: 6 }]}>{t('filmmaking.what_you_do')}</Text>
      <ChipSelect options={['photography', 'filmmaking'] as PhotographerCategory[]} value={category} onChange={(v) => v && setCategory(v as PhotographerCategory)} allowNone={false} labelOf={(k) => t(`filmmaking.cat_${k}`)} />
      <View style={{ height: spacing.lg }} />

      <Field label={t('pro_photographer.professional_name')} value={displayName} onChangeText={setDisplayName} placeholder={t('pro_photographer.e_g_gaviotta')} />
      <Field label={t('pro_photographer.about_you')} value={bio} onChangeText={setBio} multiline placeholder={t('pro_photographer.your_style_experience_and_what')} />

      {category === 'filmmaking' ? (
        <Field
          label={t('filmmaking.video_links')}
          hint={t('filmmaking.video_links_hint')}
          error={badVideo ? t('filmmaking.video_links_error') : undefined}
          value={videos}
          onChangeText={setVideos}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          placeholder="https://youtube.com/…"
        />
      ) : null}

      <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      {/* Owner (12 Dec 2026): a photographer with a studio, office or place shows its exact spot on Google Maps (optional). */}
      <MapLocationEditor value={loc} onChange={setLoc} intro={t('map_location.photographer_intro')} atPlace={t('map_location.at_place')} />

      <Text style={[font.label, { marginBottom: 6 }]}>{t('pro_photographer.regions_you_cover')}</Text>
      <ChipSelect options={REGIONS} value={regions} onChange={setRegions} multi />
      <View style={{ height: spacing.lg }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('pro_photographer.specialties')}</Text>
      <ChipSelect options={SPECIALTIES} value={specialties} onChange={setSpecialties} multi />
      <View style={{ height: spacing.lg }} />

      <Field
        label={t('pro_photographer.starting_price_in_usd_optional')}
        value={startingPrice}
        onChangeText={setStartingPrice}
        keyboardType="number-pad"
        hint={t('pro_photographer.leave_empty_to_show_ask')}
      />

      <Section title={t('pro_photographer.packages_optional')}>
        {packages.map((x, i) => (
          <Card key={i} style={{ marginBottom: spacing.sm }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={font.h3}>{x.name}</Text>
              <Text style={font.h3}>${x.price}</Text>
            </Row>
            <Muted>
              {x.duration} · {x.includes}
            </Muted>
            <Button title={t('pro_photographer.remove')} variant="ghost" small onPress={() => setPackages(packages.filter((_, j) => j !== i))} />
          </Card>
        ))}
        <Card>
          <Field label={t('pro_photographer.package_name')} value={pkg.name} onChangeText={(t) => setPkg({ ...pkg, name: t })} placeholder={t('pro_photographer.e_g_mini_session')} />
          <Row>
            <View style={{ flex: 1 }}>
              <Field label={t('pro_photographer.price')} value={pkg.price} keyboardType="number-pad" onChangeText={(t) => setPkg({ ...pkg, price: t })} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t('pro_photographer.duration')} value={pkg.duration} onChangeText={(t) => setPkg({ ...pkg, duration: t })} placeholder={t('pro_photographer.1_hour')} />
            </View>
          </Row>
          <Field label={t('pro_photographer.client_receives')} value={pkg.includes} onChangeText={(t) => setPkg({ ...pkg, includes: t })} placeholder={t('pro_photographer.20_edited_photos')} />
          <Button
            title={t('pro_photographer.add_package')}
            variant="secondary"
            icon="add"
            onPress={() => {
              // Owner (12 Dec 2026): the button looked dead; say what is missing instead.
              if (!pkg.name.trim() || !(Number(pkg.price) > 0)) {
                Alert.alert(t('pro_photographer.add_package'), t('pro_photographer.package_needs'));
                return;
              }
              setPackages([...packages, { ...pkg, price: Number(pkg.price) }]);
              setPkg({ name: '', price: '', duration: '', includes: '' });
            }}
          />
        </Card>
      </Section>

      <CodePartnerEditor kind="photographer" uid={store.authUid} pageSaved={!!p} />

      <Section title={t('pro_photographer.portfolio_photos')}>
        <Muted>
          {p ? t('pro_photographer.of_photos_published', { p: publishedCount(p), p2: photoLimit(p) }) : t('pro_photographer.your_basic_page_includes_up', { bASIC_PHOTO_LIMIT: BASIC_PHOTO_LIMIT })}
        </Muted>
        <Button
          title={t('pro_photographer.manage_photos')}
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
          title={t('pro_photographer.save_draft')}
          variant="secondary"
          onPress={() => {
            save();
            Alert.alert(t('pro_photographer.saved'), t('pro_photographer.your_draft_is_saved'));
          }}
        />
        <Button
          title={t('pro_photographer.preview')}
          variant="secondary"
          icon="eye-outline"
          onPress={() => {
            save();
            router.push({ pathname: '/photographer/[id]', params: { id: MY_PHOTOGRAPHER_ID, preview: '1' } });
          }}
        />
        {p?.status !== 'published' ? (
          <Button
            title={p?.status === 'under_review' ? t('pro_photographer.submitted_for_review') : t('pro_photographer.submit_for_review')}
            disabled={missing.length > 0 || p?.status === 'under_review'}
            onPress={() => {
              save();
              store.submitForReview('photographer');
              Alert.alert(t('pro_photographer.submitted'), t('pro_photographer.we_will_review_your_page'));
            }}
          />
        ) : (
          <Button
            title={t('pro_photographer.save_changes')}
            onPress={() => {
              save();
              router.back();
            }}
          />
        )}
        {missing.length && p?.status !== 'published' ? <Muted>{t('pro_photographer.to_submit_add')}{' '}{missing.join(', ')}.</Muted> : null}
      </View>
    </Screen>
  );
}
