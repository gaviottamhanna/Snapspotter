import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { CompactCard, CreatorCompact, StudioCompact, photographerPrice } from '../../src/components/cards';
import { Chip, Empty, Screen, Title, formatPrice } from '../../src/components/ui';
import { useStore } from '../../src/store/AppStore';
import { spacing } from '../../src/theme';

const TABS = ['Places', 'Photographers', 'Studios', 'Creators'] as const;

export default function Saved() {
  const { saved, places, photographers, studios, creators } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Places');

  const ids = (k: string) => saved.filter((s) => s.kind === k).map((s) => s.id);
  const items =
    tab === 'Places'
      ? ids('place').map((id) => places.find((p) => p.id === id)).filter(Boolean).map((p) => (
          <CompactCard
            key={p!.id}
            image={p!.images[0]}
            title={p!.name}
            subtitle={`${p!.region} · ${p!.type}`}
            meta={formatPrice(p!.price)}
            onPress={() => router.push(`/place/${p!.id}`)}
            saveKind="place"
            saveId={p!.id}
          />
        ))
      : tab === 'Photographers'
        ? ids('photographer').map((id) => photographers.find((p) => p.id === id)).filter(Boolean).map((p) => (
            <CompactCard
              key={p!.id}
              image={p!.portfolio[0]}
              title={p!.name}
              subtitle={`${p!.regions.join(', ')} · ${p!.specialties.join(', ')}`}
              meta={photographerPrice(p!)}
              onPress={() => router.push(`/photographer/${p!.id}`)}
              saveKind="photographer"
              saveId={p!.id}
            />
          ))
        : tab === 'Studios'
          ? ids('studio').map((id) => studios.find((s) => s.id === id)).filter(Boolean).map((s) => <StudioCompact key={s!.id} s={s!} />)
          : ids('creator').map((id) => creators.find((c) => c.id === id)).filter(Boolean).map((c) => <CreatorCompact key={c!.id} c={c!} />);

  return (
    <Screen>
      <Title>Saved</Title>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        {TABS.map((t) => (
          <Chip key={t} label={t} selected={tab === t} onPress={() => setTab(t)} />
        ))}
      </View>
      {items.length ? items : <Empty icon="bookmark-outline" title={`No saved ${tab.toLowerCase()} yet`} text="Tap the bookmark on anything you like to keep it here." />}
    </Screen>
  );
}
