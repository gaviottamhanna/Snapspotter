import { Ionicons } from '@expo/vector-icons';
import { HERO_GEMS, heroFirst } from '../../src/lib/heroPlaces';
import { router, useFocusEffect, useScrollToTop } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, FlatList, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlaceFeedCard } from '../../src/components/cards';
import { Chip, IconButton, Muted, PremiumTick } from '../../src/components/ui';
import { MY_PHOTOGRAPHER_ID, MY_STUDIO_ID, backendEnabled, useStore } from '../../src/store/AppStore';
import { useQuery } from '@tanstack/react-query';
import { boostedPages } from '../../src/lib/inviteFriends';
import { publicGems, type PublicGem } from '../../src/lib/gems';
import { pageId } from '../../src/lib/remote';
import { colors, font, radius, spacing } from '../../src/theme';
import { type Place, type Region, regionMatches } from '../../src/types';
import { RegionPicker, townName } from '../../src/components/RegionPicker';
import { isNearTown, type PickedTown } from '../../src/lib/towns';
import { CatalogEmpty } from '../../src/components/CatalogState';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';
import { placeThumb } from '../../src/lib/images';
import { placeName } from '../../src/lib/localized';
import { useViewSource } from '../../src/lib/viewSource';
import { dailyPick, photosLast, proFirst } from '../../src/lib/rating';
import { beirutDay } from '../../src/lib/sun';
import { StoryCircles } from '../../src/components/StoriesBar';
import { ExploreMiniSessions } from '@/components/MiniSessions';
import { ExploreCategories } from '../../src/components/Categories';

type Feed = 'For you' | 'New' | 'Free' | 'For rent';

export default function Explore() {
  const { places, photographers, studios, track, authUid } = useStore();
  useViewSource('explore', () => track({ kind: 'feature', source: 'explore' }));
  const [region, setRegion] = useState<Region | null>(null);
  // Owner (18 Dec 2026): a town or village can be picked too; places near it show.
  const [town, setTown] = useState<PickedTown | null>(null);
  const [picker, setPicker] = useState(false);
  const [feed, setFeed] = useState<Feed>('For you');
  // Owner (12 Dec 2026): tapping the Explore tab while on it goes back to the top.
  const listRef = useRef<FlatList<Place>>(null);
  useScrollToTop(listRef);

  const data = useMemo(() => {
    let list = town ? places.filter((p) => isNearTown(p.coords, town)) : places.filter((p) => regionMatches(region, p.region));
    if (feed === 'New') list = list.filter((p) => p.isNew);
    if (feed === 'Free') list = list.filter((p) => p.price.kind === 'free');
    if (feed === 'For rent') list = list.filter((p) => p.isRental);
    return feed === 'For you' ? proFirst(heroFirst(list)) : list; // featured places first, then the best photos
  }, [places, region, town, feed]);

  // Owner (13 Dec 2026): pages Featured with invite points come first.
  const sharedGems = useQuery({ queryKey: ['public-gems'], queryFn: publicGems, enabled: backendEnabled, staleTime: 30_000 });
  // New approved gems show when the person comes back to Explore.
  useFocusEffect(React.useCallback(() => { if (backendEnabled) void sharedGems.refetch(); }, [sharedGems.refetch]));
  const boosts = useQuery({ queryKey: ['boosted-pages'], queryFn: boostedPages, enabled: backendEnabled, staleTime: 10 * 60_000 });
  const boosted = useMemo(() => {
    const mine = (kind: string) => (authUid ? pageId(kind as 'photographer' | 'studio', authUid) : '');
    const ids = new Set<string>();
    for (const b of boosts.data ?? []) {
      if (b.until <= Date.now()) continue;
      ids.add(`${b.kind}:${b.id}`);
      if (b.id === mine(b.kind)) ids.add(`${b.kind}:${b.kind === 'photographer' ? MY_PHOTOGRAPHER_ID : MY_STUDIO_ID}`);
    }
    return ids;
  }, [boosts.data, authUid]);

  // Featured: Pro pages that keep their spot, and places featured now; a new order every day.
  const featured = useMemo(() => {
    const now = Date.now();
    const isBoosted = (kind: string, id: string) => boosted.has(`${kind}:${id}`);
    const items: FeaturedItem[] = [
      ...photographers.filter((p) => (p.pro && p.featured) || isBoosted('photographer', p.id)).map((p) => ({ id: `ph:${p.id}`, href: `/photographer/${p.id}`, name: p.name, premium: p.premium, image: p.portfolio[0] ?? p.avatar, sub: p.category === 'filmmaking' ? t('filmmaking.badge') : t('featured.photographer'), boosted: isBoosted('photographer', p.id) })),
      ...studios.filter((x) => (x.pro && x.featured) || isBoosted('studio', x.id)).map((x) => ({ id: `st:${x.id}`, href: `/studio/${x.id}`, name: x.name, premium: x.premium, image: x.images[0], sub: t('featured.studio'), boosted: isBoosted('studio', x.id) })),
      ...places.filter((p) => (p.featuredUntil ?? 0) > now).map((p) => ({ id: `pl:${p.id}`, href: `/place/${p.id}`, name: placeName(p), image: placeThumb(p.images[0]), sub: tOpt(p.region) })),
    ];
    // Owner (12 Dec 2026): show every featured page (a new order every day); more than 10 scroll by themselves.
    const day = dailyPick(items, beirutDay(new Date()), items.length);
    return photosLast([...day.filter((x) => x.boosted), ...day.filter((x) => !x.boosted)], (x) => !!x.image);
  }, [photographers, studios, places, boosted]);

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
          {/* Owner (13 Dec 2026): the Photo guide opens from a button, not as a row on the main page. */}
          <IconButton icon="book-outline" label={t('guide.title')} bg={colors.surface} color={colors.primary} onPress={() => router.push('/guide')} />
          <IconButton icon="map" label={t('tabs_explore.map')} bg={colors.primary} color={colors.white} onPress={() => router.push('/map')} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip icon="location-outline" label={town ? townName(town) : region ? tOpt(region) : t('tabs_explore.all_of_lebanon')} selected={!!region} onPress={() => setPicker(true)} />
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
              {/* Owner (22 Dec 2026): Explore by Category, between Featured and Hidden Gems. */}
              <ExploreCategories />
              <ExploreMiniSessions />
              <HiddenGems gems={gems} shared={sharedGems.data ?? []} />
            </>
          ) : undefined
        }
        renderItem={({ item }) => <PlaceFeedCard place={item} />}
        ListEmptyComponent={<CatalogEmpty empty={<Muted style={{ textAlign: 'center', marginTop: 40 }}>{t('tabs_explore.no_places_here_yet')}</Muted>} />}
      />

      <RegionPicker
        visible={picker}
        title={t('tabs_explore.choose_a_region')}
        onPick={(r, tw) => {
          setRegion(r);
          setTown(tw);
        }}
        onClose={() => setPicker(false)}
      />
    </SafeAreaView>
  );
}

type FeaturedItem = { id: string; href: string; name: string; premium?: boolean; image?: string; sub: string; boosted?: boolean };

/** More featured pages than this: the row moves by itself, like a video (owner, 12 Dec 2026). */
const AUTO_SCROLL_OVER = 10;
const CARD_W = 150;

function Featured({ items }: { items: FeaturedItem[] }) {
  const moving = items.length > AUTO_SCROLL_OVER;
  const listRef = useRef<FlatList<FeaturedItem>>(null);
  const offset = useRef(0);
  const pausedUntil = useRef(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {});
  }, []);
  // Two copies one after the other, so the row loops without a jump.
  const data = useMemo(() => (moving ? [...items, ...items.map((x) => ({ ...x, id: `${x.id}#2` }))] : items), [items, moving]);
  const loopWidth = items.length * (CARD_W + spacing.md);

  useEffect(() => {
    if (!moving || reduceMotion) return;
    const timer = setInterval(() => {
      if (Date.now() < pausedUntil.current) return;
      let next = offset.current + 1;
      if (next >= loopWidth) next -= loopWidth;
      offset.current = next;
      listRef.current?.scrollToOffset({ offset: next, animated: false });
    }, 30);
    return () => clearInterval(timer);
  }, [moving, reduceMotion, loopWidth]);

  // A finger on the row stops it; it starts again 4 seconds after letting go.
  const hold = () => {
    pausedUntil.current = Number.MAX_SAFE_INTEGER;
  };
  const release = () => {
    pausedUntil.current = Date.now() + 4000;
  };

  return (
    <View style={{ marginBottom: spacing.xl }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.sm }}>
        <Ionicons name="sparkles" size={16} color={colors.goldText} />
        <Text style={font.h3}>{t('featured.title')}</Text>
      </View>
      <FlatList
        ref={listRef}
        horizontal
        data={data}
        keyExtractor={(x) => x.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.x;
        }}
        onScrollBeginDrag={hold}
        onScrollEndDrag={release}
        onMomentumScrollEnd={(e) => {
          // After a swipe past the first copy, jump back to the same card in the first copy.
          const x = e.nativeEvent.contentOffset.x;
          if (moving && x >= loopWidth) {
            offset.current = x - loopWidth;
            listRef.current?.scrollToOffset({ offset: offset.current, animated: false });
          }
          release();
        }}
        getItemLayout={(_, index) => ({ length: CARD_W + spacing.md, offset: index * (CARD_W + spacing.md), index })}
        renderItem={({ item }) => (
          <Pressable onPress={() => router.push(item.href as never)} onPressIn={hold} onPressOut={release} style={{ width: CARD_W }} accessibilityLabel={`${item.name}, ${t('featured.title')}`}>
            <Photo uri={item.image} thumb style={{ width: CARD_W, height: CARD_W, borderRadius: radius.md, backgroundColor: colors.surface }} />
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

function HiddenGems({ gems, shared }: { gems: Place[]; shared: PublicGem[] }) {
  return (
    <View style={{ marginBottom: spacing.xl }}>
      <Text style={[font.h3, { marginBottom: spacing.sm }]}>{t('tabs_explore.hidden_gems_in_lebanon')}</Text>
      <FlatList
        horizontal
        data={gems}
        keyExtractor={(p) => p.id}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: spacing.md }}
        ListHeaderComponent={
          <View style={{ flexDirection: 'row', gap: spacing.md }}>
            <ShareGemCard />
            {/* Owner (16 Dec 2026): approved gems from people show here with "Photo: <name>". */}
            {shared.map((g) => (
              <Pressable key={g.id} onPress={() => router.push(`/gem/${g.id}`)} style={{ width: 150 }} accessibilityRole="button">
                <Photo uri={g.photoUrl} thumb style={{ width: 150, height: 190, borderRadius: radius.md, backgroundColor: colors.surface }} />
                <Text style={[font.label, { marginTop: 6 }]} numberOfLines={1}>{g.title}</Text>
                <Muted numberOfLines={1}>{t('gems.photo_by', { name: g.creditName })}</Muted>
              </Pressable>
            ))}
          </View>
        }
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
