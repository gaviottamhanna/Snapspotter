import { router } from 'expo-router';
import React, { useState } from 'react';
import * as Location from 'expo-location';
import { Alert, Text, View } from 'react-native';
import { CodePartnerEditor } from '../../src/components/CodePartner';
import { ContactFields, checkContact, whatsappInput } from '../../src/components/contact';
import { BillingIssueBanner, ProStatusBanner } from '../../src/components/ProStatusBanner';
import { Button, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import { BASIC_PHOTO_LIMIT, MY_STUDIO_ID, photoLimit, publishedCount, useStore } from '../../src/store/AppStore';
import { font, spacing } from '../../src/theme';
import { REGIONS, type Coords, type Region } from '../../src/types';
import { coordsFromMapsLink, isMapsLink } from '../../src/lib/mapsLink';
import { t } from '../../src/i18n';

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
  const [mapsUrl, setMapsUrl] = useState(s?.mapsUrl ?? '');
  const [pin, setPin] = useState<Coords | null>(s?.pin ?? null);
  const [locating, setLocating] = useState(false);
  const mapsError = mapsUrl.trim() && !isMapsLink(mapsUrl) ? t('pro_studio.maps_link_invalid') : undefined;
  const onMapsUrl = (v: string) => {
    setMapsUrl(v);
    const c = isMapsLink(v) ? coordsFromMapsLink(v.trim()) : null;
    if (c) setPin(c);
  };
  const useMyLocation = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        Alert.alert(t('location_new.location_needed'), t('pro_studio.allow_location_at_studio'));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setPin({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
    } catch {
      Alert.alert(t('location_new.location_unavailable'), t('pro_studio.allow_location_at_studio'));
    } finally {
      setLocating(false);
    }
  };

  const save = () =>
    store.saveStudio({ name, address, region, equipment, backdrops, hours, offersRental, offersSessions, rentalPricePerHour, sessionPrice, linkPhotographer, whatsapp: checked.whatsapp, instagram: checked.instagram, mapsUrl: mapsError ? s?.mapsUrl : mapsUrl.trim() || undefined, pin });

  const missing = [
    !name.trim() && 'studio name',
    !region && 'region',
    !address.trim() && 'address',
    !offersRental && !offersSessions && 'at least one service',
    (!s || publishedCount(s) === 0) && 'at least one published photo',
    !!(checked.errors.whatsapp || checked.errors.instagram) && 'a valid WhatsApp number / Instagram username',
    !!mapsError && 'a valid Google Maps link',
  ].filter(Boolean) as string[];

  return (
    <Screen edges={[]}>
      <BillingIssueBanner visible={store.billingIssue.studio} />
      {s ? <ProStatusBanner status={s.status} /> : null}
      <Field label={t('pro_studio.studio_name')} value={name} onChangeText={setName} placeholder={t('pro_studio.e_g_gaviotta_studios')} />
      <Field label={t('pro_studio.address')} value={address} onChangeText={setAddress} placeholder={t('pro_studio.street_area')} />
      <ContactFields value={contact} onChange={setContact} errors={checked.errors} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('pro_studio.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <View style={{ height: spacing.lg }} />

      {/* Owner (12 Dec 2026): a studio needs its location so people find it on Google Maps. */}
      <Section title={t('pro_studio.location_on_map')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('pro_studio.location_on_map_text')}</Muted>
        <Field
          label={t('pro_studio.google_maps_link')}
          value={mapsUrl}
          onChangeText={onMapsUrl}
          placeholder="https://maps.app.goo.gl/…"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          hint={t('pro_studio.google_maps_link_hint')}
          error={mapsError}
        />
        <Button
          title={locating ? t('location_new.finding_you') : pin ? t('location_new.update_pin_to_my_location') : t('pro_studio.use_location_at_studio')}
          icon="locate-outline"
          variant="secondary"
          disabled={locating}
          onPress={() => void useMyLocation()}
        />
        {pin ? (
          <Row style={{ justifyContent: 'space-between', marginTop: spacing.sm }}>
            <Muted style={{ flex: 1 }}>{t('pro_studio.pin_saved')}</Muted>
            <Button title={t('pro_studio.remove_pin')} small variant="ghost" onPress={() => setPin(null)} />
          </Row>
        ) : null}
      </Section>
      <Field label={t('pro_studio.equipment')} value={equipment} onChangeText={setEquipment} placeholder={t('pro_studio.profoto_b10_softboxes_fog_machine')} hint={t('pro_studio.separate_with_commas')} />
      <Field label={t('pro_studio.backdrops')} value={backdrops} onChangeText={setBackdrops} placeholder={t('pro_studio.white_cyclorama_black_sand')} hint={t('pro_studio.separate_with_commas')} />
      <Field label={t('pro_studio.working_hours')} value={hours} onChangeText={setHours} placeholder={t('pro_studio.mon_sat_09_00_21')} />

      <Section title={t('pro_studio.services')}>
        <Toggle label={t('pro_studio.space_rental')} hint={t('pro_studio.clients_rent_the_studio_for')} value={offersRental} onChange={setOffersRental} />
        {offersRental && <Field label={t('pro_studio.rental_price_per_hour_usd')} value={rentalPricePerHour} onChangeText={setRental} keyboardType="number-pad" hint={t('pro_studio.leave_empty_for_ask_for')} />}
        <Toggle label={t('pro_studio.photography_sessions')} hint={t('pro_studio.your_team_photographs_the_client')} value={offersSessions} onChange={setOffersSessions} />
        {offersSessions && <Field label={t('pro_studio.session_price_from_usd')} value={sessionPrice} onChangeText={setSession} keyboardType="number-pad" hint={t('pro_studio.leave_empty_for_ask_for')} />}
        {store.photographer ? (
          <Toggle label={t('pro_studio.link_my_photographer_portfolio')} hint={t('pro_studio.shows_a_link_to_s', { displayName: store.photographer.displayName })} value={linkPhotographer} onChange={setLink} />
        ) : null}
      </Section>

      <CodePartnerEditor kind="studio" uid={store.authUid} pageSaved={!!s} />

      <Section title={t('pro_studio.studio_photos')}>
        <Muted>
          {s ? t('pro_studio.of_photos_published', { s: publishedCount(s), s2: photoLimit(s, 'studio') }) : t('pro_studio.your_basic_page_includes_up', { bASIC_PHOTO_LIMIT: BASIC_PHOTO_LIMIT })} {t('pro_studio.show_the_space_backdrops_lighting')}</Muted>
        <Button
          title={t('pro_studio.manage_photos')}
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
            title={t('pro_studio.save_draft')}
            variant="secondary"
            style={{ flex: 1 }}
            onPress={() => {
              save();
              Alert.alert(t('pro_studio.saved'), t('pro_studio.your_draft_is_saved'));
            }}
          />
          <Button
            title={t('pro_studio.preview')}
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
            title={s?.status === 'under_review' ? t('pro_studio.submitted_for_review') : t('pro_studio.submit_for_review')}
            disabled={missing.length > 0 || s?.status === 'under_review'}
            onPress={() => {
              save();
              store.submitForReview('studio');
              Alert.alert(t('pro_studio.submitted'), t('pro_studio.we_will_review_your_studio'));
            }}
          />
        ) : (
          <Button
            title={t('pro_studio.save_changes')}
            onPress={() => {
              save();
              router.back();
            }}
          />
        )}
        {missing.length && s?.status !== 'published' ? <Muted>{t('pro_studio.to_submit_add')}{' '}{missing.join(', ')}.</Muted> : null}
      </View>
    </Screen>
  );
}
