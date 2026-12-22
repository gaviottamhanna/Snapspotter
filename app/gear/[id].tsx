import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { WhatsAppButton } from '../../src/components/contact';
import { Photo } from '../../src/components/Photo';
import { ReportSheet, useBlock } from '../../src/components/Safety';
import { MoreMenu, confirmDelete, type MenuAction } from '../../src/components/MoreMenu';
import { EditSheet, priceOf } from '../../src/components/EditSheet';
import { PhotoViewer } from '../../src/components/PhotoViewer';
import { Badge, Button, Empty, Muted, Row, formatDate } from '../../src/components/ui';
import { t, tOpt } from '../../src/i18n';
import { deleteGear, gearContact, gearErrorKey, gearPrice, getGear, setGearStatus, updateGear } from '../../src/lib/gear';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function GearDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const [editing, setEditing] = useState(false);
  const block = useBlock();
  const [viewing, setViewing] = useState<number | null>(null);
  const q = useQuery({ queryKey: ['gear-item', id], queryFn: () => getGear(id) });
  const g = q.data;
  if (!g) return q.isLoading ? null : <Empty icon="camera-outline" title={t('gear.not_found')} />;

  const own = g.ownerId === store.authUid;
  const rent = g.deal === 'rent';
  const frame = g.deal === 'frame';
  const pending = g.status === 'pending';
  const side = width - spacing.lg * 2;
  const reload = () => {
    void qc.invalidateQueries({ queryKey: ['gear'] });
    void qc.invalidateQueries({ queryKey: ['my-gear'] });
    void q.refetch();
  };
  const fail = (e: unknown) => Alert.alert(t('gear.failed'), t(gearErrorKey(e)));
  // Owner (22 Dec 2026): ⋮ on every post: the owner edits or deletes, others report.
  const actions: MenuAction[] = own
    ? [
        { label: t('more_menu.edit'), onPress: () => setEditing(true) },
        ...(pending ? [] : [g.status === 'listed'
          ? rent
            ? { label: t('gear_rent.pause'), onPress: () => void setGearStatus(g.id, 'hidden').then(reload, fail) }
            : { label: t('sales.mark_sold'), onPress: () => void setGearStatus(g.id, 'sold').then(reload, fail) }
          : { label: t('sales.list_again'), onPress: () => void setGearStatus(g.id, 'listed').then(reload, fail) }]),
        { label: t('sales.delete'), destructive: true, onPress: () => confirmDelete(g.title, () => void deleteGear(g).then(() => { reload(); router.back(); }, fail)) },
      ]
    : [
        { label: t('more_menu.report'), onPress: () => setReporting({ kind: 'gear', id: g.id, name: g.title }) },
        { label: t('more_menu.block'), destructive: true, onPress: () => block({ kind: 'gear', id: g.id, name: g.sellerName || g.title }, [], () => router.back()) },
      ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
      <Stack.Screen options={{ ...(rent || frame ? { title: t(frame ? 'frames.item_title' : '_layout.gear_rent_item') } : {}), headerRight: () => <MoreMenu title={g.title} actions={actions} /> }} />
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ width: side, borderRadius: radius.md }}>
        {g.photos.map((u, i) => (
          <Pressable key={u} onPress={() => setViewing(i)} accessibilityRole="imagebutton">
            <Photo uri={u} style={{ width: side, height: side, backgroundColor: colors.surface }} />
          </Pressable>
        ))}
      </ScrollView>
      {g.photos.length > 1 ? <Muted style={{ textAlign: 'center' }}>{t('gear.swipe', { count: g.photos.length })}</Muted> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h2}>{gearPrice(g)}</Text>
        {g.status !== 'listed' ? <Badge label={rent && g.status === 'hidden' ? t('gear_rent.paused') : t(`sales.status_${g.status}`)} color={colors.text} /> : null}
      </Row>
      <Text style={font.h3}>{g.title}</Text>
      <Row style={{ gap: spacing.sm, flexWrap: 'wrap' }}>
        <Badge label={t(`gear.cat_${g.category}`)} color={colors.primary} />
        {frame ? (g.sizeText ? <Badge label={g.sizeText} color={colors.info} /> : null) : <Badge label={t(`gear.cond_${g.condition}`)} color={colors.info} />}
        {g.region ? <Badge label={tOpt(g.region)} color={colors.textMuted} /> : null}
      </Row>
      {g.details ? <Text style={font.body}>{g.details}</Text> : null}
      <Muted>{t(rent ? 'gear_rent.owner' : 'gear.seller', { name: g.sellerName || t('gear.a_seller'), date: formatDate(g.createdAt) })}</Muted>
      {/* Owner (13 Dec 2026): an admin approves each frame before it shows. */}
      {pending && store.isAdmin ? (
        <Row style={{ gap: spacing.sm }}>
          <Button title={t('frames.approve')} icon="checkmark" style={{ flex: 1 }} onPress={() => void setGearStatus(g.id, 'listed').then(reload, fail)} />
          <Button title={t('frames.decline')} icon="close" variant="secondary" style={{ flex: 1 }} onPress={() => void setGearStatus(g.id, 'hidden').then(reload, fail)} />
        </Row>
      ) : pending && own ? (
        <Muted>{t('frames.pending_note')}</Muted>
      ) : null}
      {own ? (
        <Button title={t('more_menu.edit')} icon="create-outline" variant="secondary" onPress={() => setEditing(true)} />
      ) : g.status === 'listed' ? (
        <>
          <WhatsAppButton
            title={t(rent ? 'gear_rent.ask_on_whatsapp' : 'gear.buy_on_whatsapp')}
            message={t(rent ? 'gear_rent.whatsapp_message' : 'gear.whatsapp_message', { title: g.title })}
            getNumber={() =>
              gearContact(g.id).catch((e) => {
                fail(e);
                return undefined;
              })
            }
          />
          <Muted>{t(rent ? 'gear_rent.safety_tip' : 'gear.safety_tip')}</Muted>
          <Pressable onPress={() => setReporting({ kind: 'gear', id: g.id, name: g.title })} hitSlop={8}>
            <Muted style={{ textAlign: 'center', marginTop: spacing.sm }}>{t('gear.report')}</Muted>
          </Pressable>
        </>
      ) : null}
      <View style={{ height: spacing.xl }} />
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      {viewing != null ? <PhotoViewer images={g.photos} start={viewing} onClose={() => setViewing(null)} /> : null}
      <EditSheet
        visible={editing}
        title={t('more_menu.edit')}
        fields={[
          { key: 'title', label: t(frame ? 'frames.field_title' : rent ? 'gear_rent.title' : 'gear.title'), value: g.title },
          { key: 'price', label: rent ? t('gear_rent.price') : t('sales.price'), value: g.priceUsd == null ? '' : String(g.priceUsd), numeric: true, maxLength: 8 },
          { key: 'details', label: t('gear.details'), value: g.details ?? '', multiline: true },
        ]}
        onSave={async (v) => {
          await updateGear(g.id, { title: v.title, priceUsd: priceOf(v.price), details: v.details });
          reload();
        }}
        onClose={() => setEditing(false)}
      />
    </ScrollView>
  );
}
