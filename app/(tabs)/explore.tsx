import { Ionicons } from '@expo/vector-icons';
import { HERO_GEMS, heroFirst } from '../../src/lib/heroPlaces';
import { router, useScrollToTop } from 'expo-router';
import React, { useMemo, useRef, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlaceFeedCard } from '../../src/components/cards';
import { Chip, IconButton, Muted, PickerSheet, PremiumTick } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, isGovernorate, type Place, type Region, regionMatches } from '../../src/types';
import { CatalogEmpty } from '../../src/components/CatalogState';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';
import { placeThumb } from '../../src/lib/images';
import { placeName } from '../../src/lib/localized';
import { useViewSource } from '../../src/lib/viewSource';
import { dailyPick, proFirst } from '../../src/lib/rating';
import { beirutDay } from '../../src/lib/sun';
import { GuideStrip, StoryCircles } from '../../src/components/StoriesBar';

type Feed = 'For you' | 'New' | 'Free' | 'For rent';

export default function Explore() {
  const { places, photographers, studios, track } = useStore();
  useViewSource('explore', () => track({ kind: 'feature', source: 'explore' }));
  const [region, setRegion] = useState<Region | null>(null);
  const [picker, setPicker] = useState(false);
  const [feed, setFeed] = useState<Feed>('For you');
  // Owner (12 Dec 2026): tapping the Explore tab while on it goes back to the top.
  const listRef = useRef<FlatList<Place>>(null);
  useScrollToTop(listRef);

  const data = useMemo(() => {
    let list = places.filter((p) => regionMatches(region, p.region));
    if (feed === 'New') list = list.filter((p) => p.isNew);
    if (feed === 'Free') list = list.filter((p) => p.price.kind === 'free');
    if (feed === 'For rent') list = list.filter((p) => p.isRental);
    return feed === 'For you' ? proFirst(heroFirst(list)) : list; // featured places first, then the best photos
  }, [places, region, feed]);

  // Featured: Pro pages that keep their spot, and places featured now; a new order every day.
  const featured = useMemo(() => {
    const now = Date.now();
    const items: FeaturedItem[] = [
      ...photographers.filter((p) => p.pro && p.featured).map((p) => ({ id: `ph:${p.id}`, href: `/photographer/${p.id}`, name: p.name, premium: p.premium, image: p.portfolio[0] ?? p.avatar, sub: t('featured.photographer') })),
      ...studios.filter((x) => x.pro && x.featured).map((x) => ({ id: `st:${x.id}`, href: `/studio/${x.id}`, name: x.name, premium: x.premium, image: x.images[0], sub: t('featured.studio') })),
      ...places.filter((p) => (p.featuredUntil ?? 0) > now).map((p) => ({ id: `pl:${p.id}`, href: `/place/${p.id}`, name: placeName(p), image: placeThumb(p.images[0]), sub: tOpt(p.region) })),
    ];
    return dailyPick(items, beirutDay(new Date()), 8);
  }, [photographers, studios, places]);

  const gems = heroFirst(places.filter((p) => p.hiddenGem), HERO_GEMS);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      {/* Top bar: search, region, map */}
      <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Image source={require('../../assets/logo.png')} style={{ width: 34, height: 40 }} resizeMode="contain" accessibilityLabel={t('tabs_explore.snapspotter')} />
          <Pressable
            onPress={() => router.push('/search')}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.sm,
              backgroundColor: colors.surface,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.lg,
              height: 44,
            }}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <Text style={[font.body, { color: colors.textMuted }]}>{t('tabs_explore.search_places')}</Text>
          </Pressable>
          <IconButton icon="map" label={t('tabs_explore.map')} bg={colors.primary} color={colors.white} onPress={() => router.push('/map')} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip icon="location-outline" label={region ? tOpt(region) : t('tabs_explore.all_of_lebanon')} selected={!!region} onPress={() => setPicker(true)} />
          {(['For you', 'New', 'Free', 'For rent'] as Feed[]).map((f) => (
            <Chip key={f} label={tOpt(f)} selected={feed === f} onPress={() => setFeed(f)} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}
        ListHeaderComponent={
          feed === 'For you' && !region ? (
            <>
              <StoryCircles />
              {featured.length ? <Featured items={featured} /> : null}
              <GuideStrip />
              <HiddenGems gems={gems} />
            </>
          ) : undefined
        }
        renderItem={({ item }) => <PlaceFeedCard place={item} />}
        ListEmptyComponent={<CatalogEmpty empty={<Muted style={{ textAlign: 'center', marginTop: 40 }}>{t('tabs_explore.no_places_here_yet')}</Muted>} />}
      />

      <PickerSheet visible={picker} title={t('tabs_explore.choose_a_region')} options={REGIONS} isGroup={isGovernorate} onPick={setRegion} onClose={() => setPicker(false)} />
    </SafeAreaView>
  );
}

type FeaturedItem = { id: string; href: string; name: string; premium?: boolean; image?: string; sub: string };

function Featured({ items }: { items: FeaturedItem[] }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
        <Ionicons name="sparkles" size={16} color={colors.goldText} />
        <Text style={font.h3}>{t('featured.title')}</Text>
      </View>
      <FlatList
        horizontal
        data={items}
        keyExtractor={(x) => x.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(item.href as never)} style={{ width: 150 }} accessibilityLabel={`${item.name}, ${t('featured.title')}`}>
            <Photo uri={item.image} thumb style={{ width: 150, height: 150, borderRadius: radius.md, backgroundColor: colors.surface }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
              <Text style={[font.label, { flexShrink: 1 }]} numberOfLines={1}>
                {item.name}
              </Text>
              {item.premium ? <PremiumTick size={14} /> : null}
            </View>
            <Muted numberOfLines={1}>{item.sub}</Muted>
          </Pressable>
        )}
      />
    </View>
  );
}

function HiddenGems({ gems }: { gems: Place[] }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Text style={[font.h3, { marginBottom: spacing.sm }]}>{t('tabs_explore.hidden_gems_in_lebanon')}</Text>
      <FlatList
        horizontal
        data={gems}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        ListHeaderComponent={<ShareGemCard />}
        ListHeaderComponentStyle={{ marginEnd: gems.length ? spacing.md : 0 }}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(`/place/${item.id}`)} style={{ width: 150 }}>
            <Photo uri={placeThumb(item.images[0])} thumb style={{ width: 150, height: 190, borderRadius: radius.md, backgroundColor: colors.surface }} />
            <Text style={[font.label, { marginTop: 6 }]} numberOfLines={1}>
              {placeName(item)}
            </Text>
            <Muted>{tOpt(item.region)}</Muted>
          </Pressable>
        )}
      />
    </View>
  );
}

/** First card of the Hidden Gems row: send a place with your own photo and earn points (owner, 9 Dec 2026). */
function ShareGemCard() {
  return (
    <Pressable
      onPress={() => router.push('/gems/new')}
      accessibilityRole="button"
      accessibilityLabel={t('gems.share_card')}
      style={{ width: 150, height: 190, borderRadius: radius.md, backgroundColor: colors.primary, padding: spacing.md, justifyContent: 'space-between' }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={28} color={colors.white} />
      </View>
      <View>
        <Text style={[font.h3, { color: colors.white }]}>{t('gems.share_card')}</Text>
        <Text style={[font.small, { color: colors.white, marginTop: 4 }]}>{t('gems.share_card_points')}</Text>
      </View>
    </Pressable>
  );
}
