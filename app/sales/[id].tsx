import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { WhatsAppButton } from '../../src/components/contact';
import { Photo } from '../../src/components/Photo';
import { ReportSheet } from '../../src/components/Safety';
import { Badge, Empty, Muted, Row } from '../../src/components/ui';
import { t } from '../../src/i18n';
import { getSalePhoto } from '../../src/lib/market';
import { useProtectedScreen } from '../../src/lib/protect';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

export default function SaleDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const { width } = useWindowDimensions();
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const q = useQuery({ queryKey: ['sale-photo', id], queryFn: () => getSalePhoto(id) });
  useProtectedScreen(id ? [id] : []);
  const p = q.data;
  if (!p || !p.previewUrl) return q.isLoading ? null : <Empty icon="images-outline" title={t('sales.not_found')} />;

  const name =
    (p.pageKind === 'studio' ? store.studios.find((s) => s.id === p.pageId)?.name : store.photographers.find((x) => x.id === p.pageId)?.name) ?? '';
  const code = p.id.slice(0, 8).toUpperCase();
  const own = p.ownerId === store.authUid;
  const side = width - spacing.lg * 2;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm }}>
      <Photo uri={p.previewUrl} style={{ width: side, height: side, borderRadius: radius.md, backgroundColor: colors.surface }} />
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
    </ScrollView>
  );
}
