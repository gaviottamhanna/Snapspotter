import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CreatorCard, PhotographerCard, StudioCard } from '../../src/components/cards';
import { Chip, Empty, FilterButton, PickerSheet, Title } from '../../src/components/ui';
import { MY_CREATOR_ID, useStore } from '../../src/store/AppStore';
import { colors, font, radius, spacing } from '../../src/theme';
import { RegionPicker, townName } from '../../src/components/RegionPicker';
import { CONTENT_TYPES, type ContentType, SPECIALTIES, type Region, type Specialty, regionMatches } from '../../src/types';
import { CatalogEmpty } from '../../src/components/CatalogState';
import { t, tOpt } from '../../src/i18n';
import { isTrusted, photosLast, proFirst, sortByRating, tickFirst } from '../../src/lib/rating';
import { useViewSource } from '../../src/lib/viewSource';
import { useQuery } from '@tanstack/react-query';
import { AgencyCard } from '../../src/components/AgencyCard';
import { AGENCY_SERVICES, listAgencies, type AgencyService } from '../../src/lib/agencies';
import { ModelCard } from '../../src/components/ModelCard';
import { MODEL_AGES, MODEL_GENDERS, MODEL_TYPES, ageOf, inAgeRange, listModels, type ModelAge, type ModelGender, type ModelType } from '../../src/lib/models';

const PRICE = ['Under $150', '$150 – $500', '$500+', 'Ask for quote'] as const;
type PriceF = (typeof PRICE)[number];
const SERVICES = ['sessions', 'rental'] as const;
type Service = (typeof SERVICES)[number];

export default function BookAPhotographer() {
  const { photographers, studios, creators, track } = useStore();
  // Owner (12 Dec 2026): this tab also lists studios ("Book a studio").
  const [mode, setMode] = useState<'photographers' | 'studios' | 'filmmakers' | 'creators' | 'agencies' | 'models'>('photographers');
  const [content, setContent] = useState<ContentType | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [open, setOpen] = useState<'region' | 'type' | 'price' | 'service' | 'content' | 'agencyService' | 'modelType' | 'gender' | 'age' | null>(null);
  const [agencyService, setAgencyService] = useState<AgencyService | null>(null);
  const [modelType, setModelType] = useState<ModelType | null>(null);
  const [gender, setGender] = useState<ModelGender | null>(null);
  const [age, setAge] = useState<ModelAge | null>(null);
  const serviceLabel = (o: Service) => t(o === 'sessions' ? 'c_cards.photo_sessions' : 'c_cards.space_rental');
  useViewSource('photographers', () => track({ kind: 'feature', source: 'photographers' }));
  const [region, setRegion] = useState<Region | null>(null);
  // Owner (18 Dec 2026): a village can be picked; pros covering its district show.
  const [townLabel, setTownLabel] = useState<string | null>(null);
  const [type, setType] = useState<Specialty | null>(null);
  const [price, setPrice] = useState<PriceF | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [fourUp, setFourUp] = useState(false);
  const [topRated, setTopRated] = useState(false);

  const data = useMemo(
    () =>
      // Pro pages first by default (Section 9); "Top rated" orders by stars only.
      photosLast((topRated ? (xs: typeof photographers) => sortByRating(true, xs) : (xs: typeof photographers) => proFirst(xs))(photographers.filter((p) => {
        // Owner (13 Dec 2026): film makers have their own section.
        if ((p.category === 'filmmaking') !== (mode === 'filmmakers')) return false;
        if (region && !p.regions.some((r) => regionMatches(region, r))) return false;
        if (type && !p.specialties.includes(type)) return false;
        if (verifiedOnly && !isTrusted(p)) return false;
        if (fourUp && !((p.rating?.average ?? 0) >= 4)) return false;
        const sp = p.startingPrice;
        if (price === 'Ask for quote' && sp != null) return false;
        if (price === 'Under $150' && !(sp != null && sp < 150)) return false;
        if (price === '$150 – $500' && !(sp != null && sp >= 150 && sp <= 500)) return false;
        if (price === '$500+' && !(sp != null && sp > 500)) return false;
        return true;
      })), (p) => p.portfolio.length > 0),
    [photographers, mode, region, type, price, verifiedOnly, fourUp, topRated],
  );

  const studioData = useMemo(
    () =>
      photosLast((topRated ? (xs: typeof studios) => sortByRating(true, xs) : (xs: typeof studios) => proFirst(xs))(studios.filter((s) => {
        if (region && !regionMatches(region, s.region)) return false;
        if (service === 'sessions' && !s.offersSessions) return false;
        if (service === 'rental' && !s.offersRental) return false;
        // Owner (22 Dec 2026): studios filter by type of shoot and price like photographers.
        if (type && !s.specialties?.includes(type)) return false;
        const prices = [s.sessionPrice, s.rentalPricePerHour].filter((x): x is number => x != null);
        const sp = prices.length ? Math.min(...prices) : null;
        if (price === 'Ask for quote' && sp != null) return false;
        if (price === 'Under $150' && !(sp != null && sp < 150)) return false;
        if (price === '$150 – $500' && !(sp != null && sp >= 150 && sp <= 500)) return false;
        if (price === '$500+' && !(sp != null && sp > 500)) return false;
        if (verifiedOnly && !isTrusted(s)) return false;
        if (fourUp && !((s.rating?.average ?? 0) >= 4)) return false;
        return true;
      })), (s) => s.images.length > 0),
    [studios, region, service, type, price, verifiedOnly, fourUp, topRated],
  );
  const creatorData = useMemo(
    () =>
      tickFirst(photosLast(sortByRating(topRated, creators.filter((c) => {
        if (c.id === MY_CREATOR_ID) return false;
        if (region && !regionMatches(region, c.region)) return false;
        if (content && !c.contentTypes.includes(content)) return false;
        if (verifiedOnly && !isTrusted(c)) return false;
        if (fourUp && !((c.rating?.average ?? 0) >= 4)) return false;
        return true;
      })), (c) => c.samples.length > 0 || !!c.avatar)),
    [creators, region, content, verifiedOnly, fourUp, topRated],
  );
  // Owner (13 Dec 2026): ad / social media agencies get their own section.
  const agencies = useQuery({ queryKey: ['agencies'], queryFn: listAgencies, enabled: mode === 'agencies' });
  const agencyData = useMemo(
    // Premium agencies first (owner, 16 Dec 2026), then pages with photos.
    () => tickFirst(photosLast((agencies.data ?? []).filter((a) => {
      if (region && !regionMatches(region, a.region as Region)) return false;
      if (agencyService && !a.services.includes(agencyService)) return false;
      return true;
    }), (a) => a.photos.length > 0 || !!a.logoUrl)),
    [agencies.data, region, agencyService],
  );
  // Owner (16 Dec 2026): models (18+) get their own section, with gender, age and type of modelling.
  const models = useQuery({ queryKey: ['models'], queryFn: listModels, enabled: mode === 'models' });
  const modelData = useMemo(
    () => (models.data ?? []).filter((m) => {
      if (region && !regionMatches(region, m.region as Region)) return false;
      if (modelType && !m.types.includes(modelType)) return false;
      if (gender && m.gender !== gender) return false;
      if (age && !inAgeRange(ageOf(m.birthYear), age)) return false;
      return true;
    }),
    [models.data, region, modelType, gender, age],
  );
  const isModels = mode === 'models';
  const isAgencies = mode === 'agencies';
  const isStudios = mode === 'studios';
  const isCreators = mode === 'creators';
  const isFilm = mode === 'filmmakers';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top']}>
      <FlatList<any>
        data={isModels ? modelData : isAgencies ? agencyData : isCreators ? creatorData : isStudios ? studioData : data}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: spacing.lg }}
        ListHeaderComponent={
          <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
            <Title sub={t('tabs_photographers.compare_work_then_send_a')}>{t(isModels ? 'model.find_title' : isAgencies ? 'agency.find_title' : isCreators ? 'tabs_photographers.find_an_influencer' : isStudios ? 'tabs_photographers.book_a_studio' : isFilm ? 'filmmaking.book_title' : 'tabs_photographers.book_a_photographer')}</Title>
            {/* Owner (12 Dec 2026): a big Photographers | Studios switch, and closed filters that open on tap. Six sections: two rows of three. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', backgroundColor: colors.surface, borderRadius: radius.lg, padding: 4, marginVertical: spacing.sm }}>
              {(['photographers', 'studios', 'filmmakers', 'creators', 'agencies', 'models'] as const).map((m) => {
                const on = mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => setMode(m)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={{ width: '33.33%', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 10, paddingHorizontal: 2, borderRadius: radius.md, backgroundColor: on ? colors.text : 'transparent' }}
                  >
                    <Ionicons name={m === 'photographers' ? 'camera-outline' : m === 'studios' ? 'business-outline' : m === 'filmmakers' ? 'film-outline' : m === 'agencies' ? 'megaphone-outline' : m === 'models' ? 'person-outline' : 'sparkles-outline'} size={22} color={on ? colors.background : colors.text} />
                    <Text style={[font.label, { fontSize: 12, color: on ? colors.background : colors.text }]} numberOfLines={1} adjustsFontSizeToFit>{m === 'filmmakers' ? t('filmmaking.tab') : m === 'agencies' ? t('agency.tab') : m === 'models' ? t('model.tab') : t(`tabs_photographers.${m}`)}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <FilterButton label={t('tabs_photographers.region')} value={townLabel ?? (region && tOpt(region))} onPress={() => setOpen('region')} />
              {isModels ? (
                <>
                  <FilterButton label={t('model.types')} value={modelType && t(`model.type_${modelType}`)} onPress={() => setOpen('modelType')} />
                  <FilterButton label={t('model.gender')} value={gender && t(`model.gender_${gender}`)} onPress={() => setOpen('gender')} />
                  <FilterButton label={t('model.age')} value={age} onPress={() => setOpen('age')} />
                </>
              ) : isAgencies ? (
                <FilterButton label={t('agency.services')} value={agencyService && t(`agency.svc_${agencyService}`)} onPress={() => setOpen('agencyService')} />
              ) : isCreators ? (
                <FilterButton label={t('tabs_photographers.content')} value={content && tOpt(content)} onPress={() => setOpen('content')} />
              ) : isStudios ? (
                <>
                  <FilterButton label={t('tabs_photographers.service')} value={service && serviceLabel(service)} onPress={() => setOpen('service')} />
                  <FilterButton label={t('tabs_photographers.type_of_shoot')} value={type && tOpt(type)} onPress={() => setOpen('type')} />
                  <FilterButton label={t('tabs_photographers.price')} value={price && tOpt(price)} onPress={() => setOpen('price')} />
                </>
              ) : (
                <>
                  <FilterButton label={t('tabs_photographers.type_of_shoot')} value={type && tOpt(type)} onPress={() => setOpen('type')} />
                  <FilterButton label={t('tabs_photographers.price')} value={price && tOpt(price)} onPress={() => setOpen('price')} />
                </>
              )}
            </View>
            {isAgencies || isModels ? null : <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <Chip icon="shield-checkmark-outline" label={t('verified.only')} selected={verifiedOnly} onPress={() => setVerifiedOnly(!verifiedOnly)} />
              <Chip icon="star-outline" label={t('reviews.four_up')} selected={fourUp} onPress={() => setFourUp(!fourUp)} />
              <Chip icon="trending-up-outline" label={t('reviews.top_rated')} selected={topRated} onPress={() => setTopRated(!topRated)} />
            </View>}
          </View>
        }
        renderItem={({ item }) => (isModels ? <ModelCard m={item} /> : isAgencies ? <AgencyCard a={item} /> : isCreators ? <CreatorCard c={item} /> : isStudios ? <StudioCard s={item} /> : <PhotographerCard p={item} />)}
        ListEmptyComponent={
          <CatalogEmpty
            empty={
              isModels ? (
                models.isLoading ? <Empty icon="person-outline" title={t('model.loading')} /> : <Empty icon="person-outline" title={t('model.none_match')} text={t('model.none_match_text')} />
              ) : isAgencies ? (
                agencies.isLoading ? <Empty icon="megaphone-outline" title={t('agency.loading')} /> : <Empty icon="megaphone-outline" title={t('agency.none_match')} text={t('agency.none_match_text')} />
              ) : isCreators ? (
                <Empty icon="sparkles-outline" title={t('tabs_photographers.no_influencers_match')} text={t('tabs_photographers.try_another_region_or_content')} />
              ) : isStudios ? (
                <Empty icon="business-outline" title={t('tabs_photographers.no_studios_match')} text={t('tabs_photographers.try_another_region_or_service')} />
              ) : isFilm ? (
                <Empty icon="film-outline" title={t('filmmaking.none_match')} text={t('tabs_photographers.try_another_region_or_type')} />
              ) : (
                <Empty icon="camera-outline" title={t('tabs_photographers.no_photographers_match')} text={t('tabs_photographers.try_another_region_or_type')} />
              )
            }
          />
        }
      />
      <RegionPicker
        visible={open === 'region'}
        title={t('tabs_photographers.region')}
        onPick={(r, tw) => {
          setRegion(r);
          setTownLabel(tw ? townName(tw) : null);
        }}
        onClose={() => setOpen(null)}
      />
      <PickerSheet visible={open === 'type'} title={t('tabs_photographers.type_of_shoot')} allLabel={t('tabs_photographers.any')} options={SPECIALTIES} onPick={setType} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'price'} title={t('tabs_photographers.price')} allLabel={t('tabs_photographers.any')} options={PRICE} onPick={setPrice} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'content'} title={t('tabs_photographers.content')} allLabel={t('tabs_photographers.any')} options={CONTENT_TYPES} onPick={setContent} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'agencyService'} title={t('agency.services')} allLabel={t('tabs_photographers.any')} options={AGENCY_SERVICES} labelOf={(s) => t(`agency.svc_${s}`)} onPick={setAgencyService} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'modelType'} title={t('model.types')} allLabel={t('tabs_photographers.any')} options={MODEL_TYPES} labelOf={(s) => t(`model.type_${s}`)} onPick={setModelType} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'gender'} title={t('model.gender')} allLabel={t('tabs_photographers.any')} options={MODEL_GENDERS} labelOf={(g) => t(`model.gender_${g}`)} onPick={setGender} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'age'} title={t('model.age')} allLabel={t('tabs_photographers.any')} options={MODEL_AGES} labelOf={(a) => a} onPick={setAge} onClose={() => setOpen(null)} />
      <PickerSheet visible={open === 'service'} title={t('tabs_photographers.service')} allLabel={t('tabs_photographers.any')} options={SERVICES} labelOf={serviceLabel} onPick={setService} onClose={() => setOpen(null)} />
    </SafeAreaView>
  );
}
