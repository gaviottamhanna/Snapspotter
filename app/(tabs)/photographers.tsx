import React, { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PhotographerCard } from '../../src/components/cards';
import { ChipSelect, Empty, Muted, Title } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { colors, spacing } from '../../src/theme';
import { REGIONS, SPECIALTIES, type Region, type Specialty } from '../../src/types';

const PRICE = ['Under $150', '$150 – $500', '$500+', 'Ask for quote'] as const;
type PriceF = (typeof PRICE)[number];

export default function BookAPhotographer() {
  const { photographers } = useStore();
  const [region, setRegion] = useState<Region | null>(null);
  const [type, setType] = useState<Specialty | null>(null);
  const [price, setPrice] = useState<PriceF | null>(null);

  const data = useMemo(
    () =>
      photographers.filter((p) => {
        if (region && !p.regions.includes(region)) return false;
        if (type && !p.specialties.includes(type)) return false;
        const sp = p.startingPrice;
        if (price === 'Ask for quote' && sp != null) return false;
        if (price === 'Under $150' && !(sp != null && sp < 150)) return false;
        if (price === '$150 – $500' && !(sp != null && sp >= 150 && sp <= 500)) return false;
        if (price === '$500+' && !(sp != null && sp > 500)) return false;
        return true;
      }),
    [photographers, region, type, price],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <FlatList
        data={data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg }}
        ListHeaderComponent={
          <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
            <Title sub="Compare work, then send a request.">Book a Photographer</Title>
            <Muted>Region</Muted>
            <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
            <Muted>Type of shoot</Muted>
            <ChipSelect options={SPECIALTIES} value={type} onChange={setType} />
            <Muted>Price</Muted>
            <ChipSelect options={PRICE} value={price} onChange={setPrice} />
          </View>
        }
        renderItem={({ item }) => <PhotographerCard p={item} />}
        ListEmptyComponent={<Empty icon="camera-outline" title="No photographers match" text="Try another region or type of shoot." />}
      />
    </SafeAreaView>
  );
}
