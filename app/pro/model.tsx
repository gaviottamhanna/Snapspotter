import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import { t } from '../../src/i18n';
import {
  MODEL_EXPERIENCE,
  MODEL_GENDERS,
  MODEL_MAX_PHOTOS,
  MODEL_TYPES,
  ageOf,
  birthYearFor,
  deleteMyModel,
  modelContact,
  modelErrorKey,
  myModel,
  saveModel,
  validModelAge,
  type ModelExperience,
  type ModelGender,
  type ModelType,
} from '../../src/lib/models';
import { phoneE164 } from '../../src/lib/contactFormat';
import { pickImages } from '../../src/pickImages';
import { clearDraft, keepablePhoto, useFormDraft } from '../../src/lib/draft';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, type Region } from '../../src/types';

/** Owner (16 Dec 2026): a model (18+) creates their page. An admin approves it before it shows. */
export default function ModelSetup() {
  const store = useStore();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-model'], queryFn: myModel, enabled: !!store.user });
  const m = q.data ?? null;
  const myPhone = store.user?.phone ? phoneE164(store.user.countryCode, store.user.phone) : null;

  const [loaded, setLoaded] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [name, setName] = useState(store.user?.fullName ?? '');
  const [gender, setGender] = useState<ModelGender | null>(null);
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [types, setTypes] = useState<ModelType[]>([]);
  const [experience, setExperience] = useState<ModelExperience>('new');
  const [region, setRegion] = useState<Region | null>(null);
  const [about, setAbout] = useState('');
  const [rate, setRate] = useState('');
  const [instagram, setInstagram] = useState('');
  const [whatsapp, setWhatsapp] = useState(myPhone ?? '');
  const [photos, setPhotos] = useState<string[]>([]);
  const [adult, setAdult] = useState(false);
  const [ownPhotos, setOwnPhotos] = useState(false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.isLoading || loaded) return;
    setLoaded(true);
    if (!m) return;
    setPhoto(m.photoUrl);
    setName(m.name);
    setGender(m.gender);
    setAge(String(ageOf(m.birthYear)));
    setHeight(m.heightCm ? String(m.heightCm) : '');
    setTypes(m.types);
    setExperience(m.experience);
    setRegion((m.region || null) as Region | null);
    setAbout(m.about);
    setRate(m.rateFromUsd == null ? '' : String(m.rateFromUsd));
    setInstagram(m.instagram);
    setPhotos(m.photos);
    setAdult(true);
    setOwnPhotos(true);
    setPaused(m.paused);
  }, [q.isLoading, m, loaded]);

  // The number is not readable from the list; the owner gets it back through the contact function.
  useEffect(() => {
    if (!m) return;
    modelContact(m.id).then((n) => setWhatsapp(`+${n}`), () => undefined);
  }, [m]);

  // Owner (30 Dec 2026): keep what was typed, so a failed save or leaving the page loses nothing.
  const draftKey = loaded && store.user ? `model:${store.user.email || store.user.phone}` : null;
  useFormDraft(
    draftKey,
    { photo: keepablePhoto(photo) ? photo : null, name, gender, age, height, types, experience, region, about, rate, instagram, whatsapp, photos: photos.filter(keepablePhoto), adult, ownPhotos },
    (d) => {
      if (d.photo) setPhoto(d.photo);
      setName(d.name ?? name); setGender(d.gender ?? gender); setAge(d.age ?? age); setHeight(d.height ?? height);
      setTypes(d.types ?? types); setExperience(d.experience ?? experience); setRegion(d.region ?? region); setAbout(d.about ?? about);
      setRate(d.rate ?? rate); setInstagram(d.instagram ?? instagram); if (d.whatsapp) setWhatsapp(d.whatsapp);
      if (d.photos?.length) setPhotos(d.photos); setAdult(!!d.adult); setOwnPhotos(!!d.ownPhotos);
    },
  );

  if (!store.user) return <Screen><Muted>{t('c_contact.sign_in_required')}</Muted><Button title={t('agency.sign_in')} onPress={() => router.push('/login')} style={{ marginTop: spacing.md }} /></Screen>;
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;

  const save = async () => {
    const number = phoneE164('+961', whatsapp);
    const ageN = Number(age.replace(/[^0-9]/g, ''));
    const heightN = height.trim() ? Number(height.replace(/[^0-9]/g, '')) : null;
    const rateN = rate.trim() ? Number(rate.replace(/[^0-9.]/g, '')) : null;
    const insta = instagram.replace(/^@/, '').trim();
    const missing =
      name.trim().length < 2 ? t('model.need_name')
      : !photo ? t('model.need_photo')
      : !gender ? t('model.need_gender')
      : !validModelAge(ageN) ? t('model.need_age')
      : !types.length ? t('model.need_type')
      : heightN != null && !(heightN >= 100 && heightN <= 230) ? t('model.bad_height')
      : rateN != null && !(rateN >= 0 && rateN <= 100000) ? t('agency.bad_price')
      : insta && !/^[A-Za-z0-9._]{1,30}$/.test(insta) ? t('agency.bad_instagram')
      : !number ? t('gear.need_whatsapp')
      : !adult ? t('model.need_adult')
      : !ownPhotos ? t('model.need_own_photos')
      : null;
    if (missing) return Alert.alert(t('gear.check'), missing);
    setBusy(true);
    try {
      await saveModel({
        name, about, types, gender: gender!, birthYear: birthYearFor(ageN), heightCm: heightN, experience, region: region ?? '',
        instagram: insta, rateFromUsd: rateN, whatsapp: number!, paused, photo, photos,
      }, m, (up, ups) => { setPhoto(up); setPhotos(ups); });
      if (draftKey) void clearDraft(draftKey);
      await q.refetch();
      void qc.invalidateQueries({ queryKey: ['models'] });
      Alert.alert(t('model.saved'), m?.status === 'published' ? t('model.saved_text') : t('model.saved_pending'));
    } catch (e) {
      Alert.alert(t('model.failed'), t(modelErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    m &&
    Alert.alert(t('model.delete'), t('model.delete_confirm'), [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('model.delete'),
        style: 'destructive',
        onPress: () => deleteMyModel(m.id).then(() => { void qc.invalidateQueries({ queryKey: ['models'] }); router.back(); }, (e) => Alert.alert(t('model.failed'), t(modelErrorKey(e)))),
      },
    ]);

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('model.intro')}</Muted>
      {m ? (
        <Row style={{ marginBottom: spacing.md }}>
          <Badge label={t(`model.status_${m.status}`)} color={m.status === 'published' ? colors.success : m.status === 'pending' ? colors.warning : colors.danger} />
          {m.status === 'published' ? <Button title={t('model.view_page')} small variant="secondary" onPress={() => router.push(`/model/${m.id}`)} /> : null}
        </Row>
      ) : null}
      {m?.status === 'pending' ? <Muted style={{ marginBottom: spacing.md }}>{t('model.pending_note')}</Muted> : null}
      {m?.status === 'declined' ? <Muted style={{ marginBottom: spacing.md }}>{t('model.declined_note')}</Muted> : null}

      <Pressable
        onPress={async () => {
          const [uri] = await pickImages(false);
          if (uri) setPhoto(uri);
        }}
        style={{ alignItems: 'center', marginBottom: spacing.lg }}
        accessibilityRole="button"
      >
        {photo ? (
          <Photo uri={photo} style={{ width: 160, height: 200, borderRadius: radius.md, backgroundColor: colors.surface }} />
        ) : (
          <View style={{ width: 160, height: 200, borderRadius: radius.md, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="person-outline" size={48} color={colors.textMuted} />
          </View>
        )}
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{photo ? t('model.change_photo') : t('model.add_photo')}</Text>
      </Pressable>

      <Field label={t('model.name')} value={name} onChangeText={setName} maxLength={80} placeholder={t('auth_signup.e_g_lea_haddad')} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('model.gender')}</Text>
      <ChipSelect<ModelGender> options={[...MODEL_GENDERS]} value={gender} onChange={setGender} labelOf={(g) => t(`model.gender_${g}`)} />
      <Row style={{ gap: spacing.sm, marginTop: spacing.md }}>
        <Field label={t('model.age')} value={age} onChangeText={setAge} keyboardType="number-pad" maxLength={2} placeholder="24" style={{ flex: 1 }} />
        <Field label={t('model.height_cm')} value={height} onChangeText={setHeight} keyboardType="number-pad" maxLength={3} placeholder="170" style={{ flex: 1 }} />
      </Row>
      <Text style={[font.label, { marginBottom: 6 }]}>{t('model.types')}</Text>
      <ChipSelect<ModelType> options={[...MODEL_TYPES]} value={types} onChange={setTypes} multi labelOf={(s) => t(`model.type_${s}`)} />
      <Text style={[font.label, { marginBottom: 6, marginTop: spacing.md }]}>{t('model.experience')}</Text>
      <ChipSelect<ModelExperience> options={[...MODEL_EXPERIENCE]} value={experience} onChange={(v) => v && setExperience(v)} labelOf={(x) => t(`model.exp_${x}`)} />
      <Text style={[font.label, { marginBottom: 6, marginTop: spacing.md }]}>{t('jobs.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <Field label={t('model.about')} value={about} onChangeText={setAbout} maxLength={1000} multiline placeholder={t('model.about_hint')} style={{ marginTop: spacing.md }} />
      <Field label={t('model.rate_label')} value={rate} onChangeText={setRate} keyboardType="decimal-pad" maxLength={7} placeholder="100" />

      <Section title={t('model.portfolio')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {photos.map((u, i) => (
            <Pressable key={u + i} onPress={() => setPhotos((xs) => xs.filter((_, j) => j !== i))} accessibilityLabel={t('gear.remove_photo')}>
              <Photo uri={u} style={{ width: 96, height: 120, borderRadius: radius.md }} />
              <View style={{ position: 'absolute', top: 4, end: 4, backgroundColor: colors.overlay, borderRadius: 10 }}>
                <Ionicons name="close" size={16} color={colors.white} />
              </View>
            </Pressable>
          ))}
        </View>
        {photos.length < MODEL_MAX_PHOTOS ? (
          <Button
            title={t('model.add_photos')}
            icon="add"
            variant="secondary"
            style={{ marginTop: spacing.sm }}
            onPress={async () => setPhotos([...photos, ...(await pickImages(true))].slice(0, MODEL_MAX_PHOTOS))}
          />
        ) : null}
        <Muted style={{ marginTop: 4 }}>{t('model.photos_hint', { max: MODEL_MAX_PHOTOS })}</Muted>
      </Section>

      <Section title={t('agency.contact_section')}>
        <Field label={t('gear.whatsapp')} value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="+961 70 123 456" />
        <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.md }}>{t('model.whatsapp_note')}</Muted>
        <Field label={t('agency.instagram')} value={instagram} onChangeText={setInstagram} autoCapitalize="none" maxLength={31} placeholder="@yourname" />
      </Section>

      <Toggle label={t('model.adult')} hint={t('model.adult_hint')} value={adult} onChange={setAdult} />
      <Toggle label={t('model.own_photos')} hint={t('model.own_photos_hint')} value={ownPhotos} onChange={setOwnPhotos} />
      {m ? <Toggle label={t('model.hide_page')} hint={t('model.hide_page_hint')} value={paused} onChange={setPaused} /> : null}

      <Button title={m ? t('model.save') : t('model.send_for_review')} icon="person-outline" loading={busy} disabled={busy} onPress={save} style={{ marginTop: spacing.lg }} />
      {m ? <Button title={t('model.delete')} variant="ghost" onPress={remove} style={{ marginTop: spacing.sm }} /> : null}
    </Screen>
  );
}
