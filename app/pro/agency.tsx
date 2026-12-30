import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { Photo } from '../../src/components/Photo';
import { Avatar, Badge, Button, Card, ChipSelect, Field, Muted, Row, Screen, Section, Toggle } from '../../src/components/ui';
import { t } from '../../src/i18n';
import {
  AGENCY_MAX_PACKAGES,
  AGENCY_MAX_PHOTOS,
  AGENCY_SERVICES,
  agencyContact,
  agencyErrorKey,
  deleteMyAgency,
  myAgency,
  saveAgency,
  type AgencyService,
} from '../../src/lib/agencies';
import { phoneE164 } from '../../src/lib/contactFormat';
import { pickImages } from '../../src/pickImages';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, type Region, type Subscription } from '../../src/types';
import { agencyPhotoLimit, type Tier } from '../../src/lib/plans';
import { sb } from '../../src/lib/supabase';
import { clearDraft, keepablePhoto, useFormDraft } from '../../src/lib/draft';

type PkgDraft = { name: string; price: string; period: 'month' | 'once'; includes: string };
const blankPkg = (): PkgDraft => ({ name: '', price: '', period: 'month', includes: '' });

/** Owner (13 Dec 2026): an agency creates its page: services, packages, work examples, WhatsApp. */
export default function AgencySetup() {
  const store = useStore();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['my-agency'], queryFn: myAgency, enabled: !!store.user });
  const a = q.data ?? null;
  const myPhone = store.user?.phone ? phoneE164(store.user.countryCode, store.user.phone) : null;

  const [loaded, setLoaded] = useState(false);
  const [logo, setLogo] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [services, setServices] = useState<AgencyService[]>([]);
  const [region, setRegion] = useState<Region | null>(null);
  const [instagram, setInstagram] = useState('');
  const [website, setWebsite] = useState('');
  const [whatsapp, setWhatsapp] = useState(myPhone ?? '');
  const [photos, setPhotos] = useState<string[]>([]);
  // Owner (22 Dec 2026): work photos follow the agency's plan (6 without a plan; Premium no limit).
  const subQ = useQuery({
    queryKey: ['agency-sub', q.data?.id],
    enabled: !!q.data?.id,
    queryFn: async () => {
      const { data } = await sb().from('subscriptions').select('plan,tier').eq('page_kind', 'agency').eq('page_id', q.data!.id).maybeSingle();
      return data as { plan: Subscription['plan']; tier: Tier | 'house' | null } | null;
    },
  });
  const maxPhotos = subQ.data ? agencyPhotoLimit(subQ.data.plan, subQ.data.tier) : AGENCY_MAX_PHOTOS;
  const [packages, setPackages] = useState<PkgDraft[]>([blankPkg()]);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (q.isLoading || loaded) return;
    setLoaded(true);
    if (!a) return;
    setLogo(a.logoUrl);
    setName(a.name);
    setAbout(a.about);
    setServices(a.services);
    setRegion((a.region || null) as Region | null);
    setInstagram(a.instagram);
    setWebsite(a.website);
    setPhotos(a.photos);
    setPackages(a.packages.length ? a.packages.map((p) => ({ name: p.name, price: p.priceUsd == null ? '' : String(p.priceUsd), period: p.period, includes: p.includes })) : [blankPkg()]);
    setPaused(a.paused);
  }, [q.isLoading, a, loaded]);

  // The number is not readable from the list; the owner gets it back through the contact function.
  useEffect(() => {
    if (!a) return;
    agencyContact(a.id).then((n) => setWhatsapp(`+${n}`), () => undefined);
  }, [a]);

  if (!store.user) return <Screen><Muted>{t('c_contact.sign_in_required')}</Muted><Button title={t('agency.sign_in')} onPress={() => router.push('/login')} style={{ marginTop: spacing.md }} /></Screen>;
  if (q.isLoading) return <ActivityIndicator style={{ marginTop: spacing.xl }} color={colors.primary} />;

  const setPkg = (i: number, p: Partial<PkgDraft>) => setPackages((xs) => xs.map((x, j) => (j === i ? { ...x, ...p } : x)));

  // Owner (30 Dec 2026): keep what was typed, so a failed save or leaving the page loses nothing.
  const draftKey = loaded && store.user ? `agency:${store.user.email || store.user.phone}` : null;
  useFormDraft(draftKey, { logo: keepablePhoto(logo) ? logo : null, name, about, services, region, instagram, website, whatsapp, photos: photos.filter(keepablePhoto), packages }, (d) => {
    if (d.logo) setLogo(d.logo);
    if (d.name) setName(d.name); setAbout(d.about ?? about); if (d.services) setServices(d.services); setRegion(d.region ?? region);
    setInstagram(d.instagram ?? instagram); setWebsite(d.website ?? website); if (d.whatsapp) setWhatsapp(d.whatsapp);
    if (d.photos?.length) setPhotos(d.photos); if (d.packages?.length) setPackages(d.packages);
  });

  const save = async () => {
    const number = phoneE164('+961', whatsapp);
    const filled = packages.filter((p) => p.name.trim() || p.price.trim() || p.includes.trim());
    const pkgs = filled.map((p) => ({ name: p.name, priceUsd: p.price.trim() ? Number(p.price.replace(/[^0-9.]/g, '')) : null, period: p.period, includes: p.includes }));
    const web = website.trim() ? (/^https?:\/\//.test(website.trim()) ? website.trim().replace(/^http:/, 'https:') : `https://${website.trim()}`) : '';
    const insta = instagram.replace(/^@/, '').trim();
    const missing =
      name.trim().length < 2 ? t('agency.need_name')
      : !services.length ? t('agency.need_service')
      : !pkgs.length ? t('agency.need_package')
      : pkgs.some((p) => p.name.trim().length < 2) ? t('agency.need_package_name')
      : pkgs.some((p) => p.priceUsd != null && !(p.priceUsd >= 0 && p.priceUsd <= 1000000)) ? t('agency.bad_price')
      : insta && !/^[A-Za-z0-9._]{1,30}$/.test(insta) ? t('agency.bad_instagram')
      : !number ? t('gear.need_whatsapp')
      : null;
    if (missing) return Alert.alert(t('gear.check'), missing);
    setBusy(true);
    try {
      await saveAgency({ name, about, services, region: region ?? '', instagram: insta, website: web, whatsapp: number!, packages: pkgs, paused, logo, photos: photos.slice(0, maxPhotos) }, a);
      if (draftKey) void clearDraft(draftKey);
      await q.refetch();
      void qc.invalidateQueries({ queryKey: ['agencies'] });
      Alert.alert(t('agency.saved'), a?.status === 'published' ? t('agency.saved_text') : t('agency.saved_pending'));
    } catch (e) {
      Alert.alert(t('agency.failed'), t(agencyErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  const remove = () =>
    a &&
    Alert.alert(t('agency.delete'), t('agency.delete_confirm'), [
      { text: t('safety.cancel'), style: 'cancel' },
      {
        text: t('agency.delete'),
        style: 'destructive',
        onPress: () => deleteMyAgency(a.id).then(() => { void qc.invalidateQueries({ queryKey: ['agencies'] }); router.back(); }, (e) => Alert.alert(t('agency.failed'), t(agencyErrorKey(e)))),
      },
    ]);

  return (
    <Screen edges={[]}>
      <Muted style={{ marginBottom: spacing.md }}>{t('agency.intro')}</Muted>
      {a ? (
        <Row style={{ marginBottom: spacing.md }}>
          <Badge label={t(`agency.status_${a.status}`)} color={a.status === 'published' ? colors.success : a.status === 'pending' ? colors.warning : colors.danger} />
          {a.status === 'published' ? <Button title={t('agency.view_page')} small variant="secondary" onPress={() => router.push(`/agency/${a.id}`)} /> : null}
        </Row>
      ) : null}
      {a ? <Button title={t('plans_all.my_plan')} icon="star-outline" small variant="secondary" style={{ marginBottom: spacing.md, alignSelf: 'flex-start' }} onPress={() => router.push('/pro/agency-plans')} /> : null}
      {a?.status === 'pending' ? <Muted style={{ marginBottom: spacing.md }}>{t('agency.pending_note')}</Muted> : null}
      {a?.status === 'declined' ? <Muted style={{ marginBottom: spacing.md }}>{t('agency.declined_note')}</Muted> : null}

      <Pressable
        onPress={async () => {
          const [uri] = await pickImages(false);
          if (uri) setLogo(uri);
        }}
        style={{ alignItems: 'center', marginBottom: spacing.lg }}
      >
        <Avatar uri={logo ?? undefined} size={96} name={name} />
        <Text style={[font.label, { color: colors.primary, marginTop: spacing.sm }]}>{logo ? t('agency.change_logo') : t('agency.add_logo')}</Text>
      </Pressable>

      <Field label={t('agency.name')} value={name} onChangeText={setName} maxLength={80} placeholder={t('agency.name_hint')} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('agency.services')}</Text>
      <ChipSelect<AgencyService> options={[...AGENCY_SERVICES]} value={services} onChange={setServices} multi labelOf={(s) => t(`agency.svc_${s}`)} />
      <Field label={t('agency.about')} value={about} onChangeText={setAbout} maxLength={1500} multiline placeholder={t('agency.about_hint')} style={{ marginTop: spacing.md }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('jobs.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />

      <Section title={t('agency.packages')}>
        <Muted style={{ marginBottom: spacing.sm }}>{t('agency.packages_hint')}</Muted>
        <View style={{ gap: spacing.md }}>
          {packages.map((p, i) => (
            <Card key={i} style={{ gap: spacing.xs }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={font.label}>{t('agency.package_n', { n: i + 1 })}</Text>
                {packages.length > 1 ? (
                  <Pressable onPress={() => setPackages((xs) => xs.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={t('agency.remove_package')}>
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                ) : null}
              </Row>
              <Field label={t('agency.package_name')} value={p.name} onChangeText={(v) => setPkg(i, { name: v })} maxLength={60} placeholder={t('agency.package_name_hint')} />
              <Field label={t('agency.package_price')} value={p.price} onChangeText={(v) => setPkg(i, { price: v })} maxLength={8} keyboardType="decimal-pad" placeholder="300" />
              <ChipSelect<'month' | 'once'> options={['month', 'once']} value={p.period} onChange={(v) => v && setPkg(i, { period: v })} labelOf={(x) => t(`agency.period_${x}`)} />
              <Field label={t('agency.package_includes')} value={p.includes} onChangeText={(v) => setPkg(i, { includes: v })} maxLength={500} multiline placeholder={t('agency.package_includes_hint')} style={{ marginTop: spacing.sm }} />
            </Card>
          ))}
        </View>
        {packages.length < AGENCY_MAX_PACKAGES ? (
          <Button title={t('agency.add_package')} icon="add" variant="secondary" onPress={() => setPackages((xs) => [...xs, blankPkg()])} style={{ marginTop: spacing.sm }} />
        ) : null}
      </Section>

      <Section title={t('creator_id.work_examples')}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {photos.map((u, i) => (
            <Pressable key={u + i} onPress={() => setPhotos((xs) => xs.filter((_, j) => j !== i))} accessibilityLabel={t('gear.remove_photo')}>
              <Photo uri={u} style={{ width: 96, height: 96, borderRadius: radius.md }} />
              <View style={{ position: 'absolute', top: 4, end: 4, backgroundColor: colors.overlay, borderRadius: 10 }}>
                <Ionicons name="close" size={16} color={colors.white} />
              </View>
            </Pressable>
          ))}
        </View>
        {photos.length < maxPhotos ? (
          <Button
            title={t('pro_creator.add_examples')}
            icon="add"
            variant="secondary"
            style={{ marginTop: spacing.sm }}
            onPress={async () => setPhotos([...photos, ...(await pickImages(true))].slice(0, maxPhotos))}
          />
        ) : null}
        <Muted style={{ marginTop: 4 }}>{t('agency.photos_hint', { max: maxPhotos >= 1000 ? '∞' : maxPhotos })}</Muted>
      </Section>

      <Section title={t('agency.contact_section')}>
        <Field label={t('gear.whatsapp')} value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="+961 70 123 456" />
        <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.md }}>{t('agency.whatsapp_note')}</Muted>
        <Field label={t('agency.instagram')} value={instagram} onChangeText={setInstagram} autoCapitalize="none" maxLength={31} placeholder="@youragency" />
        <Field label={t('agency.website')} value={website} onChangeText={setWebsite} autoCapitalize="none" keyboardType="url" maxLength={200} placeholder="youragency.com" />
      </Section>

      {a ? <Toggle label={t('agency.hide_page')} hint={t('agency.hide_page_hint')} value={paused} onChange={setPaused} /> : null}

      <Button title={a ? t('agency.save') : t('agency.send_for_review')} icon="megaphone-outline" loading={busy} disabled={busy} onPress={save} style={{ marginTop: spacing.lg }} />
      {a ? <Button title={t('agency.delete')} variant="ghost" onPress={remove} style={{ marginTop: spacing.sm }} /> : null}
    </Screen>
  );
}
