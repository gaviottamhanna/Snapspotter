import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { CompactCard, CreatorCompact, StudioCompact, photographerPrice } from '../src/components/cards';
import { Chip, Empty, Screen, formatPrice } from '../src/components/ui';
import { useStore } from '../src/store/AppStore';
import { spacing } from '../src/theme';
import { t, tJoin, tOpt } from '../src/i18n';
import { placeThumb } from '../src/lib/images';
import { placeName } from '../src/lib/localized';
import { useViewSource } from '../src/lib/viewSource';

const TABS = ['Places', 'Photographers', 'Studios', 'Creators'] as const;

export default function Saved() {
  const { saved, places, photographers, studios, creators, track } = useStore();
  useViewSource('saved', () => track({ kind: 'feature', source: 'saved' }));
  const [tab, setTab] = useState<(typeof TABS)[number]>('Places');

  const ids = (k: string) => saved.filter((s) => s.kind === k).map((s) => s.id);
  const items =
    tab === 'Places'
      ? ids('place').map((id) => places.find((p) => p.id === id)).filter(Boolean).map((p) => (
          <CompactCard
            key={p!.id}
            image={placeThumb(p!.images[0])}
            title={placeName(p!)}
            subtitle={t('tabs_saved.text', { region: tOpt(p!.region), type: tOpt(p!.type) })}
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
              premium={p!.premium}
              pro={p!.pro}
              verified={p!.verified}
              subtitle={t('tabs_saved.text_2', { join: tJoin(p!.regions, ', '), join2: tJoin(p!.specialties, ', ') })}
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
    <Screen edges={[]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
        {TABS.map((t) => (
          <Chip key={t} label={t} selected={tab === t} onPress={() => setTab(t)} />
        ))}
      </View>
      {items.length ? items : <Empty icon="bookmark-outline" title={t('tabs_saved.no_saved_yet', { what: tOpt(tab) })} text={t('tabs_saved.tap_the_bookmark_on_anything')} />}
    </Screen>
  );
}
