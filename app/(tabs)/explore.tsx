import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { FlatList, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PlaceFeedCard } from '../../src/components/cards';
import { Chip, IconButton, Muted, PickerSheet } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { REGIONS, isGovernorate, type Place, type Region, regionMatches } from '../../src/types';
import { CatalogEmpty } from '../../src/components/CatalogState';
import { Photo } from '../../src/components/Photo';
import { t, tOpt } from '../../src/i18n';
import { placeThumb } from '../../src/lib/images';
import { placeName } from '../../src/lib/localized';
import { useViewSource } from '../../src/lib/viewSource';

type Feed = 'For you' | 'New' | 'Free' | 'For rent';

export default function Explore() {
  const { places, track } = useStore();
  useViewSource('explore', () => track({ kind: 'feature', source: 'explore' }));
  const [region, setRegion] = useState<Region | null>(null);
  const [picker, setPicker] = useState(false);
  const [feed, setFeed] = useState<Feed>('For you');

  const data = useMemo(() => {
    let list = places.filter((p) => regionMatches(region, p.region));
    if (feed === 'New') list = list.filter((p) => p.isNew);
    if (feed === 'Free') list = list.filter((p) => p.price.kind === 'free');
    if (feed === 'For rent') list = list.filter((p) => p.isRental);
    return list;
  }, [places, region, feed]);

  const gems = places.filter((p) => p.hiddenGem);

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
        data={data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}
        ListHeaderComponent={
          feed === 'For you' && !region && gems.length ? <HiddenGems gems={gems} /> : undefined
        }
        renderItem={({ item }) => <PlaceFeedCard place={item} />}
        ListEmptyComponent={<CatalogEmpty empty={<Muted style={{ textAlign: 'center', marginTop: 40 }}>{t('tabs_explore.no_places_here_yet')}</Muted>} />}
      />

      <PickerSheet visible={picker} title={t('tabs_explore.choose_a_region')} options={REGIONS} isGroup={isGovernorate} onPick={setRegion} onClose={() => setPicker(false)} />
    </SafeAreaView>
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
