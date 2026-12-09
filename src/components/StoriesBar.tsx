import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React from 'react';
import { FlatList, Image, Pressable, Text, View } from 'react-native';
import { isRTL, t } from '../i18n';
import { daysLeft, listArticles, type Article } from '../lib/guide';
import { isSeen, liveStoryPages, setStoryQueue, type StoryPage } from '../lib/proStories';
import { backendEnabled } from '../lib/supabase';
import { useStore } from '../store/AppStore';
import { colors, font, radius, spacing } from '../theme';
import { Muted } from './ui';

const RING = 68;

/** Circles at the top of Explore: pages with a story from the last 24 hours, and "Your story". */
export function StoryCircles() {
  const { photographer, studio, creator, authUid } = useStore();
  const canPost = backendEnabled && !!authUid && !!(photographer || studio || creator);
  const { data: pages = [] } = useQuery({ queryKey: ['story-pages'], queryFn: liveStoryPages, enabled: backendEnabled, staleTime: 60e3, refetchInterval: 5 * 60e3 });
  if (!pages.length && !canPost) return null;

  const open = (i: number) => {
    setStoryQueue(pages);
    router.push({ pathname: '/story/view', params: { i: String(i) } });
  };
  return (
    <FlatList
      horizontal
      data={pages}
      keyExtractor={(p) => `${p.kind}:${p.id}`}
      showsHorizontalScrollIndicator={false}
      style={{ marginBottom: spacing.lg }}
      contentContainerStyle={{ gap: spacing.md }}
      ListHeaderComponent={canPost ? <AddCircle /> : undefined}
      ListHeaderComponentStyle={{ marginEnd: spacing.md }}
      renderItem={({ item, index }) => <Circle page={item} onPress={() => open(index)} />}
    />
  );
}

function AddCircle() {
  return (
    <Pressable onPress={() => router.push('/story/new')} style={{ width: RING + 6, alignItems: 'center' }} accessibilityRole="button" accessibilityLabel={t('pro_stories.your_story')}>
      <View style={{ width: RING, height: RING, borderRadius: RING / 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.border, borderStyle: 'dashed' }}>
        <Ionicons name="add" size={30} color={colors.primary} />
      </View>
      <Text style={[font.small, { marginTop: 4 }]} numberOfLines={1}>{t('pro_stories.your_story')}</Text>
    </Pressable>
  );
}

function Circle({ page, onPress }: { page: StoryPage; onPress: () => void }) {
  const seen = isSeen(page);
  return (
    <Pressable onPress={onPress} style={{ width: RING + 6, alignItems: 'center' }} accessibilityRole="button" accessibilityLabel={t('pro_stories.open_story', { name: page.name })}>
      <View style={{ width: RING + 6, height: RING + 6, borderRadius: (RING + 6) / 2, borderWidth: 3, borderColor: seen ? colors.border : colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        {page.avatar ? (
          <Image source={{ uri: page.avatar }} style={{ width: RING - 2, height: RING - 2, borderRadius: (RING - 2) / 2, backgroundColor: colors.surface }} />
        ) : (
          <View style={{ width: RING - 2, height: RING - 2, borderRadius: (RING - 2) / 2, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={font.h3}>{page.name.slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
      </View>
      <Text style={[font.small, { marginTop: 4 }]} numberOfLines={1}>{page.name}</Text>
    </Pressable>
  );
}

export const articleTitle = (a: Article) => (isRTL ? a.titleAr : a.titleEn);
export const articleBody = (a: Article) => (isRTL ? a.bodyAr : a.bodyEn);

/** Photo guide cards in Explore: the latest articles, and "See all". */
export function GuideStrip() {
  const { data: list = [] } = useQuery({ queryKey: ['guide'], queryFn: () => listArticles(), enabled: backendEnabled, staleTime: 10 * 60e3 });
  if (!list.length) return null;
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Pressable onPress={() => router.push('/guide')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }} accessibilityRole="button">
        <Ionicons name="book-outline" size={16} color={colors.primary} />
        <Text style={[font.h3, { flex: 1 }]}>{t('guide.title')}</Text>
        <Text style={[font.label, { color: colors.primary }]}>{t('guide.see_all')}</Text>
      </Pressable>
      <FlatList
        horizontal
        data={list.slice(0, 8)}
        keyExtractor={(a) => a.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        renderItem={({ item }) => <GuideCard a={item} width={220} />}
      />
    </View>
  );
}

export function GuideCard({ a, width }: { a: Article; width?: number }) {
  const left = daysLeft(a.deadline);
  return (
    <Pressable onPress={() => router.push(`/guide/${a.id}`)} style={{ width, backgroundColor: colors.surface, borderRadius: radius.md, overflow: 'hidden' }} accessibilityRole="button">
      {a.coverUrl ? <Image source={{ uri: a.coverUrl }} style={{ width: '100%', height: 120 }} /> : (
        <View style={{ height: 70, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary }}>
          <Ionicons name={KIND_ICON[a.kind]} size={28} color={colors.white} />
        </View>
      )}
      <View style={{ padding: spacing.md, gap: 4 }}>
        <Muted>{t(`guide.kind_${a.kind}`)}{a.country ? ` · ${a.country}` : ''}</Muted>
        <Text style={font.label} numberOfLines={2}>{articleTitle(a)}</Text>
        {left !== null && left >= 0 ? <Text style={[font.small, { color: colors.danger }]}>{t('guide.days_left', { count: left })}</Text> : null}
      </View>
    </Pressable>
  );
}

export const KIND_ICON = { tip: 'bulb-outline', place: 'location-outline', competition: 'trophy-outline', story: 'book-outline', spotlight: 'star-outline' } as const;
