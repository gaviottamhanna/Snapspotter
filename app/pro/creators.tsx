import React, { useState } from 'react';
import { View } from 'react-native';
import { CreatorCompact } from '../../src/components/cards';
import { ChipSelect, Empty, Muted, Screen } from '../../src/components/ui';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { spacing } from '../../src/theme';
import { CONTENT_TYPES, REGIONS, type ContentType, type Region } from '../../src/types';

export default function FindCreators() {
  const { creators } = useStore();
  const [region, setRegion] = useState<Region | null>(null);
  const [type, setType] = useState<ContentType | null>(null);
  const list = creators.filter(
    (c) => c.id !== MY_CREATOR_ID && c.openToCollab && (!region || c.region === region) && (!type || c.contentTypes.includes(type)),
  );
  return (
    <Screen edges={[]}>
      <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <Muted>Region</Muted>
        <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
        <Muted>Content type</Muted>
        <ChipSelect options={CONTENT_TYPES} value={type} onChange={setType} />
      </View>
      {list.length ? list.map((c) => <CreatorCompact key={c.id} c={c} />) : <Empty icon="people-outline" title="No creators match" />}
    </Screen>
  );
}
