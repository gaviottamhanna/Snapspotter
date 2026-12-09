import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PinTapLayer, usePinTap } from '../src/components/PinTapLayer';
import { RatingLine } from '../src/components/Reviews';
import { Button, Chip, IconButton, Muted } from '../src/components/ui';
import { dirIcon, t } from '../src/i18n';
import { LEBANON_CAMERA, MAP_FILTERS, PhotoMapError, directionsUrl, fetchPhotoMap, filterPlaces, heritagePlaces, withHeritage, type Category, type MapFilter, type MapPlace } from '../src/lib/photoMap';
import { useMapStyle } from '../src/lib/mapStyle';
import { colors, font, radius, spacing } from '../src/theme';

/** One color and one icon per kind, so the kinds differ by shape too (not by color alone). */
export const KIND_STYLE: Record<Category, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  studio: { color: '#7B4FD6', icon: 'business' },
  photographer: { color: colors.info, icon: 'camera' },
  heritage: { color: '#B5651D', icon: 'library' },
};

function Pin({ kind, selected }: { kind: Category; selected: boolean }) {
  const s = KIND_STYLE[kind];
  const size = selected ? 38 : 30;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: s.color, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={s.icon} size={selected ? 20 : 15} color={colors.white} />
    </View>
  );
}

/**
 * Lebanon photo map (PLAN.md Part H): only photography studios, photographers and heritage sites.
 * Our 8 main heritage sites always show; studios, photographers and more heritage sites come from
 * Google Places once its key is on the server. The free map's own shops and restaurants are hidden.
 */
export default function PhotoMap() {
  const q = useQuery({
    queryKey: ['photo-map'],
    queryFn: fetchPhotoMap,
    staleTime: 60 * 60_000,
    // A missing key or server won't fix itself: say so at once. Network trouble: try once more.
    retry: (n, e) => n < 1 && !(e instanceof PhotoMapError && e.code !== 'FAILED'),
  });
  const [filter, setFilter] = useState<MapFilter>('all');
  const [selected, setSelected] = useState<MapPlace | null>(null);
  const tap = usePinTap<MapPlace>(setSelected);
  // Heritage sites first and always, even if Google Places is not switched on or fails.
  const all = useMemo(() => withHeritage(q.data?.places ?? [], heritagePlaces((k) => t(`photo_map.site_${k}`))), [q.data]);
  const shown = useMemo(() => filterPlaces(all, filter), [all, filter]);
  const count = (f: MapFilter) => filterPlaces(all, f).length;
  // The free map without its own shops and restaurants: only our three kinds show.
  const mapStyle = useMapStyle(true);
  const errorCode = q.error instanceof PhotoMapError ? q.error.code : q.error ? 'FAILED' : null;

  return (
    <View style={{ flex: 1 }}>
      {mapStyle ? (
        <Map testID="map" style={{ flex: 1 }} mapStyle={mapStyle} compass={false} touchPitch={false} onPress={tap.onMapPress}>
          <Camera initialViewState={{ center: [LEBANON_CAMERA.center.longitude, LEBANON_CAMERA.center.latitude], zoom: LEBANON_CAMERA.zoom }} />
          <PinTapLayer
            id="photo-pin-taps"
            raise={0}
            pins={shown.map((p) => ({ key: p.id, lng: p.lng, lat: p.lat }))}
            onPick={(key, e) => { const p = shown.find((x) => x.id === key); if (p) tap.pick(p, e); }}
          />
          {shown.map((p) => (
            <Marker
              key={p.id}
              id={p.id}
              lngLat={[p.lng, p.lat]}
              accessibilityLabel={`${p.name}, ${t(`photo_map.kind_${p.category}`)}`}
              onPress={(e) => tap.pick(p, e)}
            >
              <Pin kind={p.category} selected={selected?.id === p.id} />
            </Marker>
          ))}
        </Map>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.surface }} />
      )}

      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
          <IconButton icon={dirIcon('arrow-back')} label={t('map.back')} bg={colors.white} onPress={() => router.back()} />
          <View style={{ flex: 1, height: 40, borderRadius: 20, backgroundColor: colors.white, justifyContent: 'center', paddingHorizontal: spacing.lg }}>
            <Text style={font.label}>{t('photo_map.title')}</Text>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.sm }}>
          {MAP_FILTERS.map((f) => (
            <Chip
              key={f}
              label={!q.isLoading ? t('photo_map.filter_count', { label: t(`photo_map.filter_${f}`), count: count(f) }) : t(`photo_map.filter_${f}`)}
              icon={f === 'all' ? 'layers-outline' : (`${KIND_STYLE[f].icon}-outline` as never)}
              selected={filter === f}
              onPress={() => {
                setFilter(f);
                setSelected(null);
              }}
            />
          ))}
        </ScrollView>
        {q.isLoading ? <ActivityIndicator style={{ marginTop: spacing.sm }} /> : null}
        {errorCode ? (
          <View style={{ marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.white }}>
            <Text style={font.label}>{t(`photo_map.error_${errorCode.toLowerCase()}`)}</Text>
            <Muted>{t('photo_map.heritage_still_shown')}</Muted>
            {errorCode === 'FAILED' ? <Button small variant="ghost" title={t('photo_map.try_again')} onPress={() => void q.refetch()} /> : null}
          </View>
        ) : null}
      </SafeAreaView>

      {selected ? (
        <SafeAreaView edges={['bottom']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <View
            accessibilityViewIsModal
            style={{ margin: spacing.lg, backgroundColor: colors.white, borderRadius: radius.lg, padding: spacing.lg, gap: 6, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Pin kind={selected.category} selected={false} />
              <Text style={[font.h3, { flex: 1 }]} numberOfLines={2}>
                {selected.name}
              </Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('photo_map.close')} hitSlop={10} onPress={() => setSelected(null)}>
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <Muted>{t(`photo_map.kind_${selected.category}`)}</Muted>
            {selected.address ? <Text style={font.body}>{selected.address}</Text> : null}
            {selected.fixed ? null : selected.rating != null ? <RatingLine rating={{ average: selected.rating, count: selected.ratingCount }} /> : <Muted>{t('photo_map.no_rating')}</Muted>}
            <Button title={t('photo_map.directions')} icon="navigate-outline" small style={{ marginTop: spacing.sm }} onPress={() => void Linking.openURL(directionsUrl(selected))} />
            {selected.mapsUrl ? (
              <Pressable onPress={() => void Linking.openURL(selected.mapsUrl!)}>
                <Muted style={{ textAlign: 'center', marginTop: 4 }}>{t('photo_map.on_google_maps')}</Muted>
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>
      ) : null}
    </View>
  );
}
