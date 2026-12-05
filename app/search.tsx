import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { sortByRating } from '../src/lib/rating';
import type { Rating } from '../src/types';
import { TextInput, View } from 'react-native';
import { CompactCard, StudioCompact, photographerPrice } from '../src/components/cards';
import { Chip, ChipSelect, Empty, Muted, Screen, formatPrice, styles as ui } from '../src/components/ui';
import { useStore } from '../src/store/AppStore';
import { spacing } from '../src/theme';
import { PLACE_TYPES, REGIONS, SPECIALTIES, type Region, regionMatches } from '../src/types';
import { t, tJoin, tOpt } from '../src/i18n';
import { placeThumb } from '../src/lib/images';
import { placeName } from '../src/lib/localized';
import { setViewSource, useViewSource } from '../src/lib/viewSource';

type Tab = 'Places' | 'Photographers' | 'Studios';
const PRICE = ['Free', 'Paid', 'Ask for price'] as const;

/** Synonyms so Arabic / colloquial searches match. */
const SYNONYMS: Record<string, string> = {
  روفتوب: 'rooftop',
  بيروت: 'beirut',
  بحر: 'beach',
  شط: 'beach',
  البقاع: 'bekaa',
  بقاع: 'bekaa',
  جبيل: 'byblos',
  البترون: 'batroun',
  بترون: 'batroun',
  راشيا: 'rashaya',
  صيدا: 'saida',
  صور: 'tyre',
  طرابلس: 'tripoli',
  جونيه: 'jounieh',
  زحلة: 'zahle',
  بعلبك: 'baalbek',
  الشوف: 'chouf',
  عرس: 'wedding',
  مولود: 'newborn',
  ستوديو: 'studio',
  استوديو: 'studio',
  مصور: 'photographer',
};

const tokens = (q: string) =>
  q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => SYNONYMS[t] ?? t);

/** Data values in English (what the synonyms map to) plus their labels in the app language. */
const both = (values: string[]) => `${values.join(' ')} ${tJoin(values, ' ')}`;

const matches = (haystack: string, q: string) => {
  const h = haystack.toLowerCase();
  return tokens(q).every((t) => h.includes(t) || t.startsWith('photographer') || t.startsWith('studio'));
};

export default function Search() {
  const { places, photographers, studios, track } = useStore();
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

  const results = useMemo(() => sortByRating<{ rating?: Rating }>(topRated, unsorted()), [tab, q, region, kind, price, verifiedOnly, fourUp, topRated, places, photographers, studios]);
  function unsorted() {
    if (tab === 'Places')
      return places.filter(
        (p) =>
          rated(p) &&
          matches(`${p.name} ${p.nameAr ?? ''} ${both([p.region, p.type])} ${p.description} ${p.descriptionAr ?? ''}`, q) &&
          regionMatches(region, p.region) &&
          (!kind || p.type === kind) &&
          (!price ||
            (price === 'Free' ? p.price.kind === 'free' : price === 'Ask for price' ? p.price.kind === 'ask' : p.price.kind === 'hourly' || p.price.kind === 'daily')),
      );
    if (tab === 'Photographers')
      return photographers.filter(
        (p) =>
          matches(`${p.name} ${both([...p.regions, ...p.specialties])} ${p.bio}`, q) &&
          (!region || p.regions.some((r) => regionMatches(region, r))) &&
          (!kind || p.specialties.includes(kind as never)) &&
          (!verifiedOnly || !!p.verified) &&
          rated(p) &&
          (!price || (price === 'Ask for price' ? p.startingPrice == null : price === 'Paid' ? p.startingPrice != null : false)),
      );
    return studios.filter(
      (s) =>
        matches(`${s.name} ${both([s.region])} ${s.address} ${s.equipment.join(' ')} ${s.backdrops.join(' ')}`, q) &&
        regionMatches(region, s.region) &&
        (!verifiedOnly || !!s.verified) &&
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
