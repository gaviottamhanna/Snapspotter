import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WhatsAppButton } from '../../src/components/contact';
import { Photo } from '../../src/components/Photo';
import { ReportSheet } from '../../src/components/Safety';
import { Badge, Button, Empty, Muted, Row, formatDate } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { deleteGear, gearContact, gearErrorKey, getGear, setGearStatus } from '../../src/lib/gear';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function GearDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const q = useQuery({ queryKey: ['gear-item', id], queryFn: () => getGear(id) });
  const g = q.data;
  if (!g) return q.isLoading ? null : <Empty icon="camera-outline" title={t('gear.not_found')} />;

  const own = g.ownerId === store.authUid;
  const side = width - spacing.lg * 2;
  const reload = () => {
    void qc.invalidateQueries({ queryKey: ['gear'] });
    void qc.invalidateQueries({ queryKey: ['my-gear'] });
    void q.refetch();
  };
  const fail = (e: unknown) => Alert.alert(t('gear.failed'), t(gearErrorKey(e)));
  const manage = () =>
    Alert.alert(g.title, undefined, [
      { text: t('safety.cancel'), style: 'cancel' },
      g.status === 'listed'
        ? { text: t('sales.mark_sold'), onPress: () => void setGearStatus(g.id, 'sold').then(reload, fail) }
        : { text: t('sales.list_again'), onPress: () => void setGearStatus(g.id, 'listed').then(reload, fail) },
      {
        text: t('sales.delete'),
        style: 'destructive' as const,
        onPress: () =>
          void deleteGear(g).then(() => {
            reload();
            router.back();
          }, fail),
      },
    ]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: side, borderRadius: radius.md }}>
        {g.photos.map((u) => (
          <Photo key={u} uri={u} style={{ width: side, height: side, backgroundColor: colors.surface }} />
        ))}
      </ScrollView>
      {g.photos.length > 1 ? <Muted style={{ textAlign: 'center' }}>{t('gear.swipe', { count: g.photos.length })}</Muted> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h2}>{g.priceUsd != null ? `$${g.priceUsd}` : t('sales.ask_price')}</Text>
        {g.status !== 'listed' ? <Badge label={t(`sales.status_${g.status}`)} color={colors.text} /> : null}
      </Row>
      <Text style={font.h3}>{g.title}</Text>
      <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
        <Badge label={t(`gear.cat_${g.category}`)} color={colors.primary} />
        <Badge label={t(`gear.cond_${g.condition}`)} color={colors.info} />
        {g.region ? <Badge label={tOpt(g.region)} color={colors.textMuted} /> : null}
      </Row>
      {g.details ? <Text style={font.body}>{g.details}</Text> : null}
      <Muted>{t('gear.seller', { name: g.sellerName || t('gear.a_seller'), date: formatDate(g.createdAt) })}</Muted>
      {own ? (
        <Button title={t('sales.manage')} variant="secondary" onPress={manage} />
      ) : g.status === 'listed' ? (
        <>
          <WhatsAppButton
            title={t('gear.buy_on_whatsapp')}
            message={t('gear.whatsapp_message', { title: g.title })}
            getNumber={() =>
              gearContact(g.id).catch((e) => {
                fail(e);
                return undefined;
              })
            }
          />
          <Muted>{t('gear.safety_tip')}</Muted>
          <Pressable onPress={() => setReporting({ kind: 'gear', id: g.id, name: g.title })} hitSlop={8}>
            <Muted style={{ textAlign: 'center', marginTop: spacing.sm }}>{t('gear.report')}</Muted>
          </Pressable>
        </>
      ) : null}
      <View style={{ height: spacing.xl }} />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
    </ScrollView>
  );
}
