import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Text, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Photo } from '../../src/components/Photo';
import { Badge, Button, ChipSelect, Empty, Field, Muted, Row, Screen } from '../../src/components/ui';
import { formatDate } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { addSalePhoto, canSell, deleteSalePhoto, listMySalePhotos, setSaleStatus, webSearchUrl, SALE_ERAS, type SaleEra, type SalePhoto } from '../../src/lib/market';
import { pickImages } from '../../src/pickImages';
import { saleLimit } from '../../src/lib/plans';
import { useStore, type ProKind } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

/** Seller side of photos for sale: paid plan only (not the free trial), owner's rule. */
export default function ProSales() {
  const store = useStore();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const kinds: ProKind[] = [...(store.studio ? (['studio'] as const) : []), ...(store.photographer ? (['photographer'] as const) : [])];
  const [kind, setKind] = useState<ProKind | null>(kinds[0] ?? null);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [era, setEra] = useState<SaleEra>('new');
  const [busy, setBusy] = useState(false);
  const allowed = useQuery({ queryKey: ['can-sell', kind], queryFn: () => canSell(kind!), enabled: !!kind });
  const mine = useQuery({ queryKey: ['my-sale-photos'], queryFn: listMySalePhotos });
  const reload = () => {
    void qc.invalidateQueries({ queryKey: ['my-sale-photos'] });
    void qc.invalidateQueries({ queryKey: ['sale-photos'] });
  };

  if (!kind) return <Screen><Empty icon="pricetag-outline" title={t('sales.need_page')} /></Screen>;
  // Owner (12 Dec 2026): Starter 3, Plus 10, Premium unlimited photos for sale (the server checks too).
  const page = kind === 'photographer' ? store.photographer : store.studio;
  const limit = store.isAdmin || !page ? null : saleLimit(page.subscription);
  const used = (mine.data ?? []).filter((p) => p.pageKind === kind && (p.status === 'listed' || p.status === 'processing')).length;
  const full = limit != null && used >= limit;
  const saleError = (msg: string) =>
    msg.includes('SALE_LIMIT') ? t('sales.limit_reached', { count: limit ?? 0 }) : msg.includes('RATE_LIMIT') ? t('store.rate_limit') : msg.includes('row-level security') ? t('sales.needs_plan_text') : msg;
  if (allowed.data === false)
    return (
      <Screen>
        <Empty
          icon="lock-closed-outline"
          title={t('sales.needs_plan')}
          text={t('sales.needs_plan_text')}
          action={<Button title={t('pro_portfolio.see_plans')} onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })} />}
        />
      </Screen>
    );

  const upload = async () => {
    const amount = price.trim() ? Number(price.replace(/[^0-9.]/g, '')) : null;
    if (amount != null && !(amount > 0 && amount <= 10000)) return Alert.alert(t('sales.check_price'), t('sales.price_hint'));
    const [uri] = await pickImages(false);
    if (!uri) return;
    setBusy(true);
    try {
      await addSalePhoto(kind, uri, title, amount, era);
      setTitle('');
      setPrice('');
      reload();
      Alert.alert(t('sales.listed'), t('sales.listed_text'));
    } catch (e) {
      const msg = String((e as Error).message);
      Alert.alert(t('sales.not_listed'), saleError(msg));
      reload();
    } finally {
      setBusy(false);
    }
  };

  const manage = (p: SalePhoto) =>
    Alert.alert(p.title || t('sales.your_photo'), undefined, [
      { text: t('safety.cancel'), style: 'cancel' },
      p.status === 'listed'
        ? { text: t('sales.mark_sold'), onPress: () => void setSaleStatus(p.id, 'sold').then(reload) }
        : { text: t('sales.list_again'), onPress: () => void setSaleStatus(p.id, 'listed').then(reload, (e) => Alert.alert(t('sales.not_listed'), saleError(String(e.message)))) },
      ...(p.status === 'listed' ? [{ text: t('sales.hide'), onPress: () => void setSaleStatus(p.id, 'hidden').then(reload) }] : []),
      {
        text: t('sales.delete'),
        style: 'destructive' as const,
        onPress: () => void deleteSalePhoto(p).then(reload),
      },
    ]);

  const tile = (width - spacing.lg * 2 - spacing.sm) / 2;
  return (
    <Screen>
      <Muted style={{ marginBottom: spacing.md }}>{t('sales.seller_intro')}</Muted>
      {kinds.length > 1 ? (
        <ChipSelect options={kinds} value={kind} allowNone={false} onChange={(k: ProKind | null) => k && setKind(k)} labelOf={(k) => t(`jobs.as_${k}`)} />
      ) : null}
      <Text style={[font.label, { marginTop: spacing.md, marginBottom: 6 }]}>{t('sales.era')}</Text>
      <ChipSelect options={SALE_ERAS} value={era} allowNone={false} onChange={(v: SaleEra | null) => v && setEra(v)} labelOf={(k) => t(`sales.era_${k}`)} />
      <Field label={t('sales.title')} value={title} onChangeText={setTitle} maxLength={100} placeholder={t('sales.title_hint')} style={{ marginTop: spacing.md }} />
      <Field label={t('sales.price')} value={price} onChangeText={setPrice} maxLength={8} keyboardType="decimal-pad" placeholder="50" />
      <Muted style={{ marginBottom: spacing.sm }}>
        {limit == null ? t('sales.count_unlimited', { used }) : t('sales.count_of', { used, limit })}
      </Muted>
      <Button title={t('sales.upload')} icon="cloud-upload-outline" loading={busy} disabled={busy || allowed.isLoading || full} onPress={upload} />
      {full ? (
        <Button
          title={t('sales.more_with_plan')}
          small
          variant="secondary"
          style={{ marginTop: spacing.sm }}
          onPress={() => router.push({ pathname: '/pro/subscription', params: { kind } })}
        />
      ) : null}
      <Muted style={{ marginTop: spacing.sm }}>{t('sales.how_protected')}</Muted>

      <Text style={[font.h3, { marginTop: spacing.xl, marginBottom: spacing.sm }]}>{t('sales.my_photos')}</Text>
      {!mine.data?.length ? (
        <Muted>{t('sales.none_yet')}</Muted>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {mine.data.map((p) => (
            <View key={p.id} style={{ width: tile, gap: 4 }}>
              <Photo uri={p.previewUrl} style={{ width: tile, height: tile, borderRadius: radius.md, backgroundColor: colors.surface }} />
              <Row style={{ gap: 4, flexWrap: 'wrap' }}>
                <Badge label={t(`sales.status_${p.status}`)} color={p.status === 'listed' ? colors.success : colors.text} />
              </Row>
              <Text style={font.label} numberOfLines={1}>{p.title || t('sales.your_photo')}</Text>
              <Muted>{p.priceUsd != null ? `$${p.priceUsd}` : t('sales.ask_price')}</Muted>
              <Muted>{t('sales.proof', { date: formatDate(p.createdAt), code: (p.sha256 ?? '—').slice(0, 12) })}</Muted>
              <Button title={t('sales.manage')} small variant="secondary" onPress={() => manage(p)} />
              {p.previewUrl ? (
                <Button title={t('sales.find_copies')} small variant="secondary" icon="search-outline" onPress={() => void Linking.openURL(webSearchUrl(p.previewUrl!))} />
              ) : null}
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
