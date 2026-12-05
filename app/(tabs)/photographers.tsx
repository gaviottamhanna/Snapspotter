import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PhotographerCard } from '../../src/components/cards';
import { Chip, ChipSelect, Empty, Muted, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, spacing } from '../../src/theme';
import { REGIONS, SPECIALTIES, type Region, type Specialty, regionMatches } from '../../src/types';
import { CatalogEmpty } from '../../src/components/CatalogState';
import { t } from '../../src/i18n';
import { proFirst, sortByRating } from '../../src/lib/rating';
import { useViewSource } from '../../src/lib/viewSource';

const PRICE = ['Under $150', '$150 – $500', '$500+', 'Ask for quote'] as const;
type PriceF = (typeof PRICE)[number];

export default function BookAPhotographer() {
  const { photographers, track } = useStore();
  useViewSource('photographers', () => track({ kind: 'feature', source: 'photographers' }));
  const [region, setRegion] = useState<Region | null>(null);
  const [type, setType] = useState<Specialty | null>(null);
  const [price, setPrice] = useState<PriceF | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [fourUp, setFourUp] = useState(false);
  const [topRated, setTopRated] = useState(false);

  const data = useMemo(
    () =>
      // Pro pages first by default (Section 9); "Top rated" orders by stars only.
      (topRated ? (xs: typeof photographers) => sortByRating(true, xs) : (xs: typeof photographers) => proFirst(xs))(photographers.filter((p) => {
        if (region && !p.regions.some((r) => regionMatches(region, r))) return false;
        if (type && !p.specialties.includes(type)) return false;
        if (verifiedOnly && !p.verified) return false;
        if (fourUp && !((p.rating?.average ?? 0) >= 4)) return false;
        const sp = p.startingPrice;
        if (price === 'Ask for quote' && sp != null) return false;
        if (price === 'Under $150' && !(sp != null && sp < 150)) return false;
        if (price === '$150 – $500' && !(sp != null && sp >= 150 && sp <= 500)) return false;
        if (price === '$500+' && !(sp != null && sp > 500)) return false;
        return true;
      })),
    [photographers, region, type, price, verifiedOnly, fourUp, topRated],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <FlatList
        data={data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg }}
        ListHeaderComponent={
          <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
            <Title sub={t('tabs_photographers.compare_work_then_send_a')}>{t('tabs_photographers.book_a_photographer')}</Title>
            <Muted>{t('tabs_photographers.region')}</Muted>
            <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
            <Muted>{t('tabs_photographers.type_of_shoot')}</Muted>
            <ChipSelect options={SPECIALTIES} value={type} onChange={setType} />
            <Muted>{t('tabs_photographers.price')}</Muted>
            <ChipSelect options={PRICE} value={price} onChange={setPrice} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Chip icon="shield-checkmark-outline" label={t('verified.only')} selected={verifiedOnly} onPress={() => setVerifiedOnly(!verifiedOnly)} />
              <Chip icon="star-outline" label={t('reviews.four_up')} selected={fourUp} onPress={() => setFourUp(!fourUp)} />
              <Chip icon="trending-up-outline" label={t('reviews.top_rated')} selected={topRated} onPress={() => setTopRated(!topRated)} />
            </View>
          </View>
        }
        renderItem={({ item }) => <PhotographerCard p={item} />}
        ListEmptyComponent={<CatalogEmpty empty={<Empty icon="camera-outline" title={t('tabs_photographers.no_photographers_match')} text={t('tabs_photographers.try_another_region_or_type')} />} />}
      />
    </SafeAreaView>
  );
}
