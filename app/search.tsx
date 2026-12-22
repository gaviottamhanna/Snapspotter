import { isTrusted } from '../src/lib/rating';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { photosLast, proFirst, sortByRating } from '../src/lib/rating';
import type { Rating } from '../src/types';
import { TextInput, View } from 'react-native';
import { CompactCard, StudioCompact, photographerPrice } from '../src/components/cards';
import { Chip, ChipSelect, Empty, Muted, Screen, formatPrice, styles as ui } from '../src/components/ui';
import { useStore } from '../src/store/AppStore';
import { spacing } from '../src/theme';
import { PLACE_TYPES, REGIONS, SPECIALTIES, type Region, governorateOf, regionMatches } from '../src/types';
import { matchesQuery } from '../src/lib/searchText';
import { t, tJoin, tOpt } from '../src/i18n';
import { placeThumb } from '../src/lib/images';
import { placeName } from '../src/lib/localized';
import { setViewSource, useViewSource } from '../src/lib/viewSource';

type Tab = 'Places' | 'Photographers' | 'Studios';
const PRICE = ['Free', 'Paid', 'Ask for price'] as const;

/** Data values in English (what the synonyms map to) plus their labels in the app language. */
const both = (list: (string | undefined)[]) => {
  const values = list.filter((v): v is string => !!v); // an old, unknown region has no governorate
  return `${values.join(' ')} ${tJoin(values, ' ')}`;
};

// "photographer" / "studio" pick the tab rather than filter the list.
const matches = (haystack: string, q: string) => matchesQuery(haystack, q, (term) => term.startsWith('photographer') || term.startsWith('studio'));

export default function Search() {
  const { places, photographers, studios, track, loadSearchAliases, searchPlacesFuzzy, searchAliases } = useStore();
  useQuery({ queryKey: ['search-aliases'], queryFn: loadSearchAliases, staleTime: 6 * 3_600_000 });
  useViewSource('search', () => track({ kind: 'feature', source: 'search' }));
  const [q, setQ] = useState('');
  const initialTab: Tab = /photographer|مصور/i.test(q) ? 'Photographers' : 'Places';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [region, setRegion] = useState<Region | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [price, setPrice] = useState<(typeof PRICE)[number] | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [fourUp, setFourUp] = useState(false);
  const [topRated, setTopRated] = useState(false);
  const rated = (x: { rating?: { average: number } }) => !fourUp || (x.rating?.average ?? 0) >= 4;

  // Pages opened from here count "search" and the words typed; searches are counted once typing stops.
  useEffect(() => {
    setViewSource('search', q);
    const words = q.trim();
    if (words.length < 2 && !region) return;
    const id = setTimeout(() => track({ kind: 'search', term: words || undefined, region: region ?? undefined }), 1500);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, region]);

  // The server also finds places with spelling mistakes in long texts (pg_trgm); waits until typing stops.
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const id = setTimeout(() => setDebounced(q.trim()), 400);
    return () => clearTimeout(id);
  }, [q]);
  const fuzzy = useQuery({
    queryKey: ['search-places', debounced],
    queryFn: () => searchPlacesFuzzy(debounced),
    enabled: tab === 'Places' && debounced.length >= 3,
    staleTime: 300_000,
  });
  const serverHits = useMemo(() => new Set(debounced === q.trim() ? fuzzy.data ?? [] : []), [fuzzy.data, debounced, q]);

  // Default order: Pro pages first (Section 9); "Top rated" orders by stars only.
  const results = useMemo(() => photosLast<unknown>(
    topRated ? sortByRating<{ rating?: Rating }>(true, unsorted()) : proFirst<{ pro?: boolean; featuredUntil?: number }>(unsorted()),
    // Owner (12 Dec 2026): pages without photos last (places keep their order).
    (x) => { const o = x as { portfolio?: unknown[]; images?: unknown[] }; return tab === 'Places' || !!(o.portfolio?.length || o.images?.length); },
  ), [tab, q, region, kind, price, verifiedOnly, fourUp, topRated, places, photographers, studios, serverHits, searchAliases]);
  function unsorted() {
    if (tab === 'Places')
      return places.filter(
        (p) =>
          rated(p) &&
          (serverHits.has(p.id) || matches(`${p.name} ${p.nameAr ?? ''} ${both([p.region, governorateOf(p.region), p.type])} ${p.description} ${p.descriptionAr ?? ''}`, q)) &&
          regionMatches(region, p.region) &&
          (!kind || p.type === kind) &&
          (!price ||
            (price === 'Free' ? p.price.kind === 'free' : price === 'Ask for price' ? p.price.kind === 'ask' : p.price.kind === 'hourly' || p.price.kind === 'daily')),
      );
    if (tab === 'Photographers')
      return photographers.filter(
        (p) =>
          matches(`${p.name} ${both([...p.regions, ...p.regions.map(governorateOf), ...p.specialties])} ${p.bio}`, q) &&
          (!region || p.regions.some((r) => regionMatches(region, r))) &&
          (!kind || p.specialties.includes(kind as never)) &&
          (!verifiedOnly || isTrusted(p)) &&
          rated(p) &&
          (!price || (price === 'Ask for price' ? p.startingPrice == null : price === 'Paid' ? p.startingPrice != null : false)),
      );
    return studios.filter(
      (s) =>
        matches(`${s.name} ${both([s.region, governorateOf(s.region), ...(s.specialties ?? [])])} ${s.address} ${s.equipment.join(' ')} ${s.backdrops.join(' ')}`, q) &&
        (!kind || (s.specialties ?? []).includes(kind as never)) &&
        regionMatches(region, s.region) &&
        (!verifiedOnly || isTrusted(s)) &&
        rated(s) &&
        (!price || price !== 'Free'),
    );
  }

  return (
    <Screen edges={[]}>
      <TextInput
        autoFocus
        value={q}
        onChangeText={(t) => {
          setQ(t);
          if (/photographer|مصور/i.test(t)) setTab('Photographers');
          else if (/studio|ستوديو/i.test(t)) setTab('Studios');
        }}
        placeholder={t('search.try_rooftop_beirut_or_newborn')}
        style={ui.input}
        returnKeyType="search"
      />
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginVertical: spacing.md }}>
        {(['Places', 'Photographers', 'Studios'] as Tab[]).map((tb) => (
          <Chip
            key={tb}
            label={tOpt(tb)}
            selected={tab === tb}
            onPress={() => {
              setTab(tb);
              setKind(null);
            }}
          />
        ))}
      </View>
      <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
        <ChipSelect options={REGIONS} value={region} onChange={setRegion} />
        {tab !== 'Studios' && (
          <ChipSelect options={tab === 'Places' ? PLACE_TYPES : SPECIALTIES} value={kind as never} onChange={setKind} />
        )}
        <ChipSelect options={PRICE} value={price} onChange={setPrice} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {tab !== 'Places' ? (
            <Chip icon="shield-checkmark-outline" label={t('verified.only')} selected={verifiedOnly} onPress={() => setVerifiedOnly(!verifiedOnly)} />
          ) : null}
          <Chip icon="star-outline" label={t('reviews.four_up')} selected={fourUp} onPress={() => setFourUp(!fourUp)} />
          <Chip icon="trending-up-outline" label={t('reviews.top_rated')} selected={topRated} onPress={() => setTopRated(!topRated)} />
        </View>
      </View>
      <Muted>{t('search.results', { count: results.length })}</Muted>
      {results.length === 0 ? (
        <Empty icon="search" title={t('search.no_results')} text={t('search.try_fewer_words_or_another')} />
      ) : tab === 'Places' ? (
        (results as typeof places).map((p) => (
          <CompactCard
            key={p.id}
            image={placeThumb(p.images[0])}
            title={placeName(p)}
            subtitle={t('search.text', { region: tOpt(p.region), type: tOpt(p.type) })}
            meta={formatPrice(p.price)}
            rating={p.rating}
            onPress={() => router.push(`/place/${p.id}`)}
            saveKind="place"
            saveId={p.id}
          />
        ))
      ) : tab === 'Photographers' ? (
        (results as typeof photographers).map((p) => (
          <CompactCard
            key={p.id}
            image={p.portfolio[0]}
            title={p.name}
            verified={p.verified}
            pro={p.pro}
            premium={p.premium}
            rating={p.rating}
            subtitle={t('search.text_2', { join: tJoin(p.regions, ', '), join2: tJoin(p.specialties, ', ') })}
            meta={photographerPrice(p)}
            onPress={() => router.push(`/photographer/${p.id}`)}
            saveKind="photographer"
            saveId={p.id}
          />
        ))
      ) : (
        (results as typeof studios).map((s) => <StudioCompact key={s.id} s={s} />)
      )}
    </Screen>
  );
}
