import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Easing, Image, Pressable, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WhatsAppButton } from '../../src/components/contact';
import { ReportSheet } from '../../src/components/Safety';
import { isRTL, t } from '../../src/i18n';
import { whatsappMessage } from '../../src/lib/contact';
import { deleteStory, markSeen, pageHref, pageStories, seeStory, storyQueue, storyViewers, type Story } from '../../src/lib/proStories';
import { pageId } from '../../src/lib/remote';
import { StoryViewersSheet } from '../../src/components/StoryViewers';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useStore, type SafetyTarget } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';

const SHOW_MS = 6000;

/** Full-screen stories of one page after another, like Instagram. Tap the end side for the next one. */
export default function StoryViewer() {
  const { i = '0' } = useLocalSearchParams<{ i: string }>();
  const store = useStore();
  const qc = useQueryClient();
  const pages = useMemo(() => storyQueue(), []);
  const [pageIx, setPageIx] = useState(Number(i) || 0);
  const [stories, setStories] = useState<Story[] | null>(null);
  const [ix, setIx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [report, setReport] = useState<SafetyTarget | null>(null);
  const [viewersOf, setViewersOf] = useState<string | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const page = pages[pageIx];

  useEffect(() => {
    if (!page) return void router.back();
    let alive = true;
    setStories(null);
    setIx(0);
    pageStories(page.kind, page.id).then((s) => alive && setStories(s)).catch(() => alive && setStories([]));
    return () => { alive = false; };
  }, [page]);

  const next = () => {
    if (!stories || !page) return;
    if (ix < stories.length - 1) return setIx(ix + 1);
    markSeen(page, page.latest);
    if (pageIx < pages.length - 1) setPageIx(pageIx + 1);
    else router.back();
  };
  const prev = () => {
    if (ix > 0) setIx(ix - 1);
    else if (pageIx > 0) setPageIx(pageIx - 1);
  };

  useEffect(() => {
    if (!stories) return;
    if (!stories.length) return next();
    if (paused || report || viewersOf) return progress.stopAnimation();
    progress.setValue(0);
    const anim = Animated.timing(progress, { toValue: 1, duration: SHOW_MS, easing: Easing.linear, useNativeDriver: false });
    anim.start(({ finished }) => finished && next());
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories, ix, paused, report, viewersOf]);

  const story = stories?.[ix];
  const mine = !!page && !!store.authUid && page.id === pageId(page.kind, store.authUid);
  // Count the view (others' stories), or load who watched (my own).
  useEffect(() => {
    if (story && store.authUid && !mine) seeStory(story.id);
  }, [story, store.authUid, mine]);
  const views = useQuery({ queryKey: ['story-viewers', story?.id], queryFn: () => storyViewers(story!.id), enabled: !!story && mine });

  if (!page) return null;
  const list = page.kind === 'photographer' ? store.photographers : page.kind === 'studio' ? store.studios : store.creators;
  const entry = (list as { id: string; whatsapp?: string; hasWhatsapp?: boolean }[]).find((p) => p.id === page.id);
  // Owner (13 Dec 2026): a menu (•••) on my own story to delete it.
  const openMenu = (s: Story) => {
    setPaused(true);
    const resume = () => setPaused(false);
    Alert.alert(t('pro_stories.delete_q'), undefined, [
      { text: t('gems.cancel'), style: 'cancel', onPress: resume },
      {
        text: t('pro_stories.delete'), style: 'destructive', onPress: async () => {
          try {
            await deleteStory(s.id);
          } catch {
            resume();
            return Alert.alert(t('pro_stories.failed'));
          }
          void qc.invalidateQueries({ queryKey: ['story-pages'] });
          const left = (stories ?? []).filter((x) => x.id !== s.id);
          setIx((n) => Math.min(n, Math.max(0, left.length - 1)));
          setStories(left);
          resume();
        },
      },
    ], { cancelable: true, onDismiss: resume });
  };
  const openPage = () => router.replace(pageHref(page.kind, page.id, store.authUid) as never);

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar barStyle="light-content" />
      {story ? <Image source={{ uri: story.url }} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} resizeMode="contain" /> : null}
      {!stories ? <ActivityIndicator color={colors.white} style={{ flex: 1 }} /> : null}

      {/* Tap areas: start side goes back, end side goes on; holding pauses. */}
      <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' }}>
        <Pressable style={{ flex: 1 }} onPress={isRTL ? next : prev} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel={isRTL ? t('pro_stories.next') : t('pro_stories.previous')} />
        <Pressable style={{ flex: 2 }} onPress={isRTL ? prev : next} onLongPress={() => setPaused(true)} onPressOut={() => setPaused(false)} accessibilityLabel={isRTL ? t('pro_stories.previous') : t('pro_stories.next')} />
      </View>

      <SafeAreaView style={{ flex: 1 }} pointerEvents="box-none">
        <View style={{ flexDirection: 'row', gap: 3, paddingHorizontal: spacing.sm, paddingTop: spacing.sm }} pointerEvents="none">
          {(stories ?? []).map((s, n) => (
            <View key={s.id} style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.35)', overflow: 'hidden' }}>
              <Animated.View style={{ height: 3, backgroundColor: colors.white, width: n < ix ? '100%' : n > ix ? '0%' : progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.sm }}>
          <Pressable onPress={openPage} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 }} accessibilityRole="link">
            {page.avatar ? <Image source={{ uri: page.avatar }} style={{ width: 34, height: 34, borderRadius: 17 }} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={[font.label, { color: colors.white }]} numberOfLines={1}>{page.name}</Text>
              {story ? <Text style={[font.small, { color: 'rgba(255,255,255,0.8)' }]}>{ago(story.createdAt)}</Text> : null}
            </View>
          </Pressable>
          {story && mine ? (
            <Pressable onPress={() => openMenu(story)} hitSlop={10} accessibilityLabel={t('pro_stories.more')}>
              <Ionicons name="ellipsis-horizontal" size={24} color={colors.white} />
            </Pressable>
          ) : null}
          {story && !mine ? (
            <Pressable onPress={() => setReport({ kind: 'story', id: story.id, name: page.name })} hitSlop={10} accessibilityLabel={t('pro_stories.report')}>
              <Ionicons name="flag-outline" size={22} color={colors.white} />
            </Pressable>
          ) : null}
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t('pro_stories.close')}>
            <Ionicons name="close" size={28} color={colors.white} />
          </Pressable>
        </View>

        <View style={{ flex: 1 }} pointerEvents="none" />

        <View style={{ padding: spacing.lg, gap: spacing.sm }}>
          {story && mine ? (
            <Pressable onPress={() => setViewersOf(story.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: spacing.xs }} accessibilityRole="button">
              <Ionicons name="eye-outline" size={20} color={colors.white} />
              <Text style={[font.label, { color: colors.white }]}>{t('pro_stories.seen_by', { count: views.data?.length ?? 0 })}</Text>
            </Pressable>
          ) : null}
          {story?.caption ? (
            <Text style={[font.body, { color: colors.white, backgroundColor: 'rgba(0,0,0,0.45)', padding: spacing.sm, borderRadius: radius.sm, overflow: 'hidden' }]}>{story.caption}</Text>
          ) : null}
          {entry && store.authUid && !mine ? (
            <WhatsAppButton page={{ ...entry, kind: page.kind }} message={whatsappMessage[page.kind](page.name)} title={t('pro_stories.whatsapp')} />
          ) : null}
          <Pressable onPress={openPage} style={{ alignSelf: 'center', paddingVertical: spacing.sm }} accessibilityRole="link">
            <Text style={[font.label, { color: colors.white }]}>{t('pro_stories.see_page')}</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <ReportSheet target={report} onClose={() => setReport(null)} canBlock={false} />
      <StoryViewersSheet storyId={viewersOf} onClose={() => setViewersOf(null)} />
    </View>
  );
}

function ago(at: number) {
  const h = Math.floor((Date.now() - at) / 3600e3);
  if (h >= 1) return t('pro_stories.hours_ago', { count: h });
  return t('pro_stories.minutes_ago', { count: Math.max(1, Math.floor((Date.now() - at) / 60e3)) });
}
