import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, ChipSelect, Field, Muted, Row, Screen } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { phoneE164 } from '../../src/lib/contactFormat';
import {
  FRAME_CATEGORIES,
  GEAR_CATEGORIES,
  GEAR_CONDITIONS,
  GEAR_MAX_PHOTOS,
  gearDeal,
  gearErrorKey,
  gearPrice,
  listMyGear,
  postGear,
  type GearCategory,
  type GearCondition,
} from '../../src/lib/gear';
import { pickImages } from '../../src/pickImages';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, type Region } from '../../src/types';
import { clearDraft, keepablePhoto, useFormDraft } from '../../src/lib/draft';

/** List an item of equipment for sale or for rent, and see your own items. */
export default function NewGear() {
  const deal = gearDeal(useLocalSearchParams<{ deal?: string }>().deal);
  const rent = deal === 'rent';
  const frame = deal === 'frame';
  const k = (key: string) => (frame ? `frames.${key}` : rent ? `gear_rent.${key}` : `gear.${key}`);
  const [size, setSize] = useState('');
  const store = useStore();
  const qc = useQueryClient();
  const myPhone = store.user?.phone ? phoneE164(store.user.countryCode, store.user.phone) : null;
  const [photos, setPhotos] = useState<string[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<GearCategory | null>(null);
  const [condition, setCondition] = useState<GearCondition | null>(deal === 'frame' ? 'new' : null);
  const [price, setPrice] = useState('');
  const [region, setRegion] = useState<Region | null>(null);
  const [details, setDetails] = useState('');
  const [whatsapp, setWhatsapp] = useState(myPhone ?? '');
  const [busy, setBusy] = useState(false);
  const mine = useQuery({ queryKey: ['my-gear'], queryFn: listMyGear });
  const myItems = (mine.data ?? []).filter((g) => g.deal === deal);

  // Owner (30 Dec 2026): keep what was typed, so a failed save or leaving the page loses nothing.
  const draftKey = `gear:${deal}:${store.user?.email || store.user?.phone || 'guest'}`;
  useFormDraft(draftKey, { photos: photos.filter(keepablePhoto), title, category, condition, price, region, details, whatsapp, size }, (d) => {
    if (d.photos?.length) setPhotos(d.photos);
    setTitle(d.title ?? ''); setCategory(d.category ?? null); if (d.condition) setCondition(d.condition);
    setPrice(d.price ?? ''); setRegion(d.region ?? null); setDetails(d.details ?? ''); if (d.whatsapp) setWhatsapp(d.whatsapp); setSize(d.size ?? '');
  });

  const addPhotos = async () => {
    const uris = await pickImages(true);
    setPhotos((p) => [...p, ...uris].slice(0, GEAR_MAX_PHOTOS));
  };

  const submit = async () => {
    const amount = price.trim() ? Number(price.replace(/[^0-9.]/g, '')) : null;
    const number = phoneE164('+961', whatsapp);
    const missing =
      photos.length === 0 ? t('gear.need_photo')
      : title.trim().length < 2 ? t(k('need_title'))
      : !category ? t('gear.need_category')
      : !condition ? t('gear.need_condition')
      : frame && !size.trim() ? t('frames.need_size')
      : amount != null && !(amount > 0 && amount <= 100000) ? t('sales.price_hint')
      : !number ? t('gear.need_whatsapp')
      : null;
    if (missing) return Alert.alert(t('gear.check'), missing);
    setBusy(true);
    try {
      await postGear({ title, category: category!, condition: condition!, priceUsd: amount, details, region: region ?? '', whatsapp: number!, photoUris: photos, deal, sizeText: frame ? size : undefined });
      void clearDraft(draftKey);
      setSize('');
      setPhotos([]);
      setTitle('');
      setPrice('');
      setDetails('');
      void qc.invalidateQueries({ queryKey: ['gear'] });
      void mine.refetch();
      Alert.alert(t(k('listed')), t(k('listed_text')));
    } catch (e) {
      Alert.alert(t('gear.failed'), t(gearErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {rent || frame ? <Stack.Screen options={{ title: t(frame ? 'frames.new_title' : '_layout.gear_rent_new') }} /> : null}
      <Muted style={{ marginBottom: spacing.md }}>{t(k('seller_intro'))}</Muted>

      <Text style={[font.label, { marginBottom: 6 }]}>{t('gear.photos', { max: GEAR_MAX_PHOTOS })}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, marginBottom: spacing.md }}>
        {photos.map((u) => (
          <Pressable key={u} onPress={() => setPhotos((p) => p.filter((x) => x !== u))} accessibilityLabel={t('gear.remove_photo')}>
            <Photo uri={u} style={{ width: 84, height: 84, borderRadius: radius.md }} />
            <View style={{ position: 'absolute', top: 4, end: 4, backgroundColor: colors.overlay, borderRadius: 10 }}>
              <Ionicons name="close" size={16} color={colors.white} />
            </View>
          </Pressable>
        ))}
        {photos.length < GEAR_MAX_PHOTOS ? (
          <Pressable
            onPress={addPhotos}
            accessibilityRole="button"
            accessibilityLabel={t('gear.add_photos')}
            style={{ width: 84, height: 84, borderRadius: radius.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="add" size={28} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </ScrollView>

      <Field label={t(frame ? 'frames.field_title' : k('title'))} value={title} onChangeText={setTitle} maxLength={100} placeholder={t(frame ? 'frames.title_hint' : 'gear.title_hint')} />
      {frame ? <Field label={t('frames.size')} value={size} onChangeText={setSize} maxLength={40} placeholder={t('frames.size_hint')} /> : null}
      <Text style={[font.label, { marginBottom: 6 }]}>{t('gear.category')}</Text>
      <ChipSelect<GearCategory> options={frame ? [...FRAME_CATEGORIES] : [...GEAR_CATEGORIES]} value={category} onChange={setCategory} labelOf={(c) => t(`gear.cat_${c}`)} />
      {frame ? null : (
        <>
          <Text style={[font.label, { marginTop: spacing.md, marginBottom: 6 }]}>{t('gear.condition')}</Text>
          <ChipSelect options={GEAR_CONDITIONS} value={condition} onChange={setCondition} labelOf={(c) => t(`gear.cond_${c}`)} />
        </>
      )}
      <Field label={rent ? t('gear_rent.price') : t('sales.price')} value={price} onChangeText={setPrice} maxLength={8} keyboardType="decimal-pad" placeholder={rent ? '30' : '500'} style={{ marginTop: spacing.md }} />
      <Text style={[font.label, { marginBottom: 6 }]}>{t('jobs.region')}</Text>
      <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
      <Field label={t('gear.details')} value={details} onChangeText={setDetails} maxLength={1000} multiline placeholder={t('gear.details_hint')} style={{ marginTop: spacing.md }} />
      <Field label={t('gear.whatsapp')} value={whatsapp} onChangeText={setWhatsapp} keyboardType="phone-pad" placeholder="+961 70 123 456" />
      <Muted style={{ marginTop: -spacing.sm, marginBottom: spacing.md }}>{t(k('whatsapp_note'))}</Muted>
      <Button title={t(k('post'))} icon={frame ? 'easel-outline' : rent ? 'time-outline' : 'pricetag-outline'} loading={busy} disabled={busy} onPress={submit} />

      <Text style={[font.h3, { marginTop: spacing.xl, marginBottom: spacing.sm }]}>{t('gear.my_items')}</Text>
      {!myItems.length ? (
        <Muted>{t(k('none_yet'))}</Muted>
      ) : (
        <View style={{ gap: spacing.sm }}>
          {myItems.map((g) => (
            <Pressable key={g.id} onPress={() => router.push(`/gear/${g.id}`)} accessibilityRole="button">
              <Row style={{ gap: spacing.md }}>
                <Photo uri={g.thumbUrl ?? g.photos[0]} style={{ width: 56, height: 56, borderRadius: radius.sm, backgroundColor: colors.surface }} />
                <View style={{ flex: 1 }}>
                  <Text style={font.label} numberOfLines={1}>{g.title}</Text>
                  <Muted>{gearPrice(g)}</Muted>
                </View>
                <Badge label={t(`sales.status_${g.status}`)} color={g.status === 'listed' ? colors.success : g.status === 'pending' ? colors.warning : colors.text} />
              </Row>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
