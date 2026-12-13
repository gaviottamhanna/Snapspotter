import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { t, locale } from '../i18n';
import { spotsLeft, upcomingMiniSessions, type MiniSession } from '../lib/miniSessions';
import type { ProKind } from '../lib/plans';
import { pageId } from '../lib/remote';
import { backendEnabled } from '../lib/supabase';
import { MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { WhatsAppButton, type ContactPage } from './contact';
import { Badge, Muted, Row } from './ui';

/** "Sat 20 Dec" (Beirut date). */
export function dayLabel(date: string): string {
  const d = new Date(`${date}T12:00:00+02:00`);
  return d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Beirut' });
}

const priceText = (s: MiniSession) => (s.priceUsd == null ? t('mini.price_ask') : t('mini.price', { price: s.priceUsd }));

/** One mini session: title, day, place, length, price and spots left. */
export function MiniSessionCard({ s, muted, children, by }: { s: MiniSession; muted?: boolean; children?: React.ReactNode; by?: string }) {
  const left = spotsLeft(s);
  return (
    <View style={{ padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md, opacity: muted ? 0.6 : 1, gap: 4 }}>
      <Row style={{ justifyContent: 'space-between', gap: spacing.sm }}>
        <Text style={[font.h3, { flex: 1 }]} numberOfLines={2}>
          {s.title}
        </Text>
        <Badge label={left ? t('mini.spots_left', { count: left }) : t('mini.full')} color={left ? colors.success : colors.danger} />
      </Row>
      {by ? <Muted numberOfLines={1}>{by}</Muted> : null}
      <Row style={{ gap: 6 }}>
        <Ionicons name="calendar-outline" size={15} color={colors.textMuted} />
        <Text style={font.body}>
          {dayLabel(s.date)}
          {s.timeNote ? ` · ${s.timeNote}` : ''}
        </Text>
      </Row>
      <Row style={{ gap: 6 }}>
        <Ionicons name="location-outline" size={15} color={colors.textMuted} />
        <Text style={[font.body, { flex: 1 }]} numberOfLines={1}>
          {s.location}
        </Text>
      </Row>
      <Text style={font.label}>
        {t('mini.minutes', { count: s.durationMin })} · {priceText(s)}
      </Text>
      {s.notes ? <Muted>{s.notes}</Muted> : null}
      {children}
    </View>
  );
}

/** Upcoming mini sessions on a photographer or studio page, each with Book on WhatsApp. */
export function PageMiniSessions({ kind, page, name }: { kind: ProKind; page: ContactPage; name: string }) {
  const { authUid } = useStore();
  const mine = page.id === MY_PHOTOGRAPHER_ID || page.id === MY_STUDIO_ID;
  const id = mine && authUid ? pageId(kind, authUid) : page.id;
  const q = useQuery({ queryKey: ['mini-upcoming', kind, id], queryFn: () => upcomingMiniSessions({ kind, id }), enabled: backendEnabled && !id.startsWith('me-') });
  const list = q.data ?? [];
  if (!list.length) return null;
  return (
    <View style={{ marginTop: spacing.xl }}>
      <Row style={{ gap: 6, marginBottom: spacing.sm }}>
        <Ionicons name="calendar" size={18} color={colors.primary} />
        <Text style={font.h3}>{t('mini.title')}</Text>
      </Row>
      {list.map((s) => (
        <MiniSessionCard key={s.id} s={s}>
          {!mine && spotsLeft(s) > 0 ? (
            <View style={{ marginTop: spacing.sm }}>
              <WhatsAppButton
                page={page}
                title={t('mini.book_whatsapp')}
                message={t('mini.whatsapp_message', { name, title: s.title, date: dayLabel(s.date), location: s.location })}
              />
            </View>
          ) : null}
        </MiniSessionCard>
      ))}
    </View>
  );
}

/** Explore: the next mini sessions of all pages, soonest first. Hidden when there are none. */
export function ExploreMiniSessions() {
  const { photographers, studios } = useStore();
  const q = useQuery({ queryKey: ['mini-upcoming', 'all'], queryFn: () => upcomingMiniSessions(), enabled: backendEnabled, staleTime: 5 * 60_000 });
  const items = (q.data ?? [])
    .map((s) => {
      const p = s.pageKind === 'photographer' ? photographers.find((x) => x.id === s.pageId) : studios.find((x) => x.id === s.pageId);
      return p ? { s, name: p.name, href: `/${s.pageKind}/${s.pageId}` } : null;
    })
    .filter((x): x is { s: MiniSession; name: string; href: string } => !!x && spotsLeft(x.s) > 0)
    .slice(0, 12);
  if (!items.length) return null;
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Row style={{ gap: 6, marginBottom: spacing.sm }}>
        <Ionicons name="calendar" size={16} color={colors.primary} />
        <Text style={font.h3}>{t('mini.explore_title')}</Text>
      </Row>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(x) => x.s.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(item.href as never)} style={{ width: 230 }} accessibilityLabel={`${item.s.title}, ${item.name}`}>
            <MiniSessionCard s={item.s} by={item.name} />
          </Pressable>
        )}
      />
    </View>
  );
}
