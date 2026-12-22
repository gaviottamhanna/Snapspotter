import { Stack, router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MoreMenu, confirmDelete, type MenuAction } from '../../src/components/MoreMenu';
import { EditSheet, priceOf } from '../../src/components/EditSheet';
import { PhotoViewer } from '../../src/components/PhotoViewer';
import { WhatsAppButton } from '../../src/components/contact';
import { Photo } from '../../src/components/Photo';
import { ReportSheet, useBlock } from '../../src/components/Safety';
import { Badge, Empty, Muted, Row } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { deleteSalePhoto, getSalePhoto, setSaleStatus, updateSalePhoto } from '../../src/lib/market';
import { useProtectedScreen } from '../../src/lib/protect';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function SaleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const { width } = useWindowDimensions();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const [editing, setEditing] = useState(false);
  const block = useBlock();
  const [viewing, setViewing] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['sale-photo', id], queryFn: () => getSalePhoto(id) });
  useProtectedScreen(id ? [id] : []);
  const p = q.data;
  if (!p || !p.previewUrl) return q.isLoading ? null : <Empty icon="images-outline" title={t('sales.not_found')} />;

  const name =
    (p.pageKind === 'studio' ? store.studios.find((s) => s.id === p.pageId)?.name : store.photographers.find((x) => x.id === p.pageId)?.name) ?? '';
  const code = p.id.slice(0, 8).toUpperCase();
  const own = p.ownerId === store.authUid;
  const side = width - spacing.lg * 2;
  const reload = () => {
    void q.refetch();
    void qc.invalidateQueries({ queryKey: ['sale-photos'] });
    void qc.invalidateQueries({ queryKey: ['my-sale-photos'] });
  };
  const fail = (e: unknown) => Alert.alert(t('more_menu.not_saved'), e instanceof Error ? e.message : String(e));
  // Owner (22 Dec 2026): ⋮ on every post: the owner edits or deletes, others report.
  const actions: MenuAction[] = own
    ? [
        { label: t('more_menu.edit'), onPress: () => setEditing(true) },
        p.status === 'listed'
          ? { label: t('sales.mark_sold'), onPress: () => void setSaleStatus(p.id, 'sold').then(reload, fail) }
          : { label: t('sales.list_again'), onPress: () => void setSaleStatus(p.id, 'listed').then(reload, fail) },
        { label: t('sales.delete'), destructive: true, onPress: () => confirmDelete(p.title || code, () => void deleteSalePhoto(p).then(() => { reload(); router.back(); }, fail)) },
      ]
    : [
        { label: t('more_menu.report'), onPress: () => setReporting({ kind: p.pageKind, id: p.pageId, name: name || code }) },
        { label: t('more_menu.block'), destructive: true, onPress: () => block({ kind: p.pageKind, id: p.pageId, name: name || code }, [p.pageId], () => router.back()) },
      ];

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
      <Stack.Screen options={{ headerRight: () => <MoreMenu title={p.title || code} actions={actions} /> }} />
      <Pressable onPress={() => setViewing(true)} accessibilityRole="imagebutton">
        <Photo uri={p.previewUrl} style={{ width: side, height: side, borderRadius: radius.md, backgroundColor: colors.surface }} />
      </Pressable>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h2}>{p.priceUsd != null ? `$${p.priceUsd}` : t('sales.ask_price')}</Text>
        {p.status === 'sold' ? <Badge label={t('sales.sold')} color={colors.text} /> : null}
      </Row>
      {p.title ? <Text style={font.h3}>{p.title}</Text> : null}
      {name ? (
        <Pressable onPress={() => router.push(p.pageKind === 'studio' ? `/studio/${p.pageId}` : `/photographer/${p.pageId}`)}>
          <Text style={[font.label, { color: colors.primary }]}>{name}</Text>
        </Pressable>
      ) : null}
      <Muted>{t('sales.code', { code })}</Muted>
      <Muted>{t('sales.protected_note')}</Muted>
      {!own && p.status === 'listed' ? (
        <>
          <WhatsAppButton
            page={{ kind: p.pageKind, id: p.pageId, hasWhatsapp: true }}
            title={t('sales.buy_on_whatsapp')}
            message={t('sales.whatsapp_message', { title: p.title || code, code })}
          />
          <Pressable onPress={() => setReporting({ kind: p.pageKind, id: p.pageId, name: name || code })} hitSlop={8}>
            <Muted style={{ textAlign: 'center' }}>{t('sales.report')}</Muted>
          </Pressable>
        </>
      ) : null}
      <ReportSheet target={reporting} onClose={() => setReporting(null)} />
      {viewing ? <PhotoViewer images={[p.previewUrl]} start={0} onClose={() => setViewing(false)} /> : null}
      <EditSheet
        visible={editing}
        title={t('more_menu.edit')}
        fields={[
          { key: 'title', label: t('more_menu.title'), value: p.title },
          { key: 'price', label: t('sales.price'), value: p.priceUsd == null ? '' : String(p.priceUsd), numeric: true, maxLength: 8 },
        ]}
        onSave={async (v) => {
          await updateSalePhoto(p.id, { title: v.title, priceUsd: priceOf(v.price) });
          reload();
        }}
        onClose={() => setEditing(false)}
      />
    </ScrollView>
  );
}
