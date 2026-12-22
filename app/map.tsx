import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Camera, GeoJSONSource, Layer, Map, Marker, NativeUserLocation, type CameraRef } from '@maplibre/maplibre-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { photographerPrice } from '../src/components/cards';
import { Chip, IconButton, Muted, formatPrice, withLbp } from '../src/components/ui';
import { REGION_CENTERS } from '../src/data/mock';
import { backendEnabled, useStore } from '../src/store/AppStore';
import { useQuery } from '@tanstack/react-query';
import { publicGems } from '../src/lib/gems';
import { colors, font, radius, spacing } from '../src/theme';
import { type Coords, type PlaceType, type Region } from '../src/types';
import { Photo } from '../src/components/Photo';
import { PinTapLayer, usePinTap } from '../src/components/PinTapLayer';
import { dirIcon, t, tJoin, tOpt } from '../src/i18n';
import { placeThumb } from '../src/lib/images';
import { placeName } from '../src/lib/localized';
import { useViewSource } from '../src/lib/viewSource';
import { ZOOM, circlePolygon, useMapStyle } from '../src/lib/mapStyle';
import { RegionPicker, townName } from '../src/components/RegionPicker';
import type { PickedTown } from '../src/lib/towns';
import { directionsUrl } from '../src/lib/photoMap';
import { CATEGORIES, categoryOf, isCategoryKey, type CategoryKey } from '../src/lib/categories';

const LEBANON_CENTER: [number, number] = [35.86, 33.87];

/**
 * Map filters. Owner (16 Dec 2026): Hidden Gems from people get their own button. Owner (22 Dec 2026):
 * the "Explore by Category" categories are the map's filters too (Studios is one of them).
 */
type Layer = 'Places' | 'Hidden Gems' | 'Photographers' | CategoryKey;
/** Owner (22 Dec 2026): four buttons on top; "Places" opens a panel of place categories on the map. */
const TOP: Layer[] = ['Places', 'Hidden Gems', 'Photographers', 'studios'];
const PLACE_CATS = CATEGORIES.filter((c) => c.key !== 'studios').map((c) => c.key);
const isPlaceLayer = (l: Layer) => l === 'Places' || (isCategoryKey(l) && l !== 'studios');
const typesOf = (l: Layer): readonly PlaceType[] | undefined => (isCategoryKey(l) ? categoryOf(l).types : undefined);
const layerIcon = (l: Layer): React.ComponentProps<typeof Ionicons>['name'] =>
  l === 'Places' ? 'image-outline' : l === 'Hidden Gems' ? 'diamond-outline' : l === 'Photographers' ? 'camera-outline' : categoryOf(l).icon;
const layerLabel = (l: Layer) => (isCategoryKey(l) ? t(`categories.${l}`) : tOpt(l));
type Pin = {
  key: string;
  layer: Layer;
  coords: Coords;
  approximate: boolean;
  /** The page's own Google Maps link: "Open in Google Maps" opens it as it is (owner, 12 Dec 2026). */
  mapsUrl?: string;
  title: string;
  subtitle: string;
  price: string;
  image?: string;
  href: string;
  /** Opening hours or "ask for availability" (places; owner, 22 Dec 2026). */
  availability?: string;
};

/** Private places that hide their address are shown at a rounded (~1 km) position. */
const blur = (c: Coords): Coords => ({
  latitude: Math.round(c.latitude * 100) / 100,
  longitude: Math.round(c.longitude * 100) / 100,
});

const pinColor = (l: Layer) => (l === 'Hidden Gems' || l === 'Photographers' ? colors.gold : l === 'studios' ? colors.accent : colors.green);

export default function MapScreen() {
  const { places, photographers, studios, track } = useStore();
  useViewSource('map', () => track({ kind: 'feature', source: 'map' }));
  const cameraRef = useRef<CameraRef>(null);
  const mapStyle = useMapStyle(false);
  // A category page's "Show on map" opens the map with that category picked.
  const params = useLocalSearchParams<{ category?: string }>();
  const [layer, setLayer] = useState<Layer>(isCategoryKey(params.category) ? params.category : 'Places');
  const [catsOpen, setCatsOpen] = useState(false);
  const [selected, setSelected] = useState<Pin | null>(null);
  const tap = usePinTap<Pin>(setSelected);
  const [region, setRegion] = useState<Region | null>(null);
  const [picker, setPicker] = useState(false);
  const [hasLocation, setHasLocation] = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      setHasLocation(true);
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      // Only zoom to the user if they are in/near Lebanon.
      const { latitude, longitude } = pos.coords;
      if (latitude > 32.9 && latitude < 34.8 && longitude > 35 && longitude < 36.8) {
        cameraRef.current?.flyTo({ center: [longitude, latitude], zoom: ZOOM.nearMe, duration: 600 });
      }
    })().catch(() => {});
  }, []);

  // Owner (18 Dec 2026): a town or village can be picked too; the map flies to it.
  const [townLabel, setTownLabel] = useState<string | null>(null);
  const goToRegion = (r: Region | null, town: PickedTown | null = null) => {
    setRegion(r);
    setTownLabel(town ? townName(town) : null);
    setSelected(null);
    if (town) {
      cameraRef.current?.flyTo({ center: [town.lng, town.lat], zoom: ZOOM.nearMe, duration: 600 });
      return;
    }
    const c = r ? REGION_CENTERS[r] : null;
    cameraRef.current?.flyTo({
      center: c ? [c.longitude, c.latitude] : LEBANON_CENTER,
      zoom: c ? ZOOM.region : ZOOM.lebanon,
      duration: 600,
    });
  };

  // Owner (16 Dec 2026): approved Hidden Gems from people show with the places.
  const sharedGems = useQuery({ queryKey: ['public-gems'], queryFn: publicGems, enabled: backendEnabled, staleTime: 30_000 });
  const pins: Pin[] = useMemo(() => {
    if (layer === 'Hidden Gems') {
      const gemPins: Pin[] = (sharedGems.data ?? []).flatMap((g) => {
        const c = g.coords ?? REGION_CENTERS[g.region as Region];
        return c ? [{
          key: `gem:${g.id}`, layer, coords: c, approximate: !g.coords,
          title: g.title, subtitle: t('gems.on_map', { name: g.creditName }), price: '', image: g.photoUrl, href: `/gem/${g.id}`,
        }] : [];
      });
      // Places the admin marked as Hidden Gems show here too.
      return [...placePins().filter((pin) => places.find((p) => p.id === pin.key)?.hiddenGem), ...gemPins];
    }
    if (layer === 'Places' || typesOf(layer)) return placePins();
    return otherPins();
  }, [layer, places, photographers, studios, sharedGems.data]);

  function placePins(): Pin[] {
      const types = typesOf(layer);
      return places.filter((p) => !types || types.includes(p.type)).map((p) => ({
        key: p.id,
        layer,
        coords: p.exactLocationVisible ? p.coords : blur(p.coords),
        approximate: !p.exactLocationVisible,
        title: placeName(p),
        subtitle: t('map.text', { region: tOpt(p.region), type: tOpt(p.type) }),
        price: formatPrice(p.price),
        image: placeThumb(p.images[0]),
        href: `/place/${p.id}`,
        availability: p.hours ? t('categories.open_hours', { hours: p.hours }) : p.isRental ? t('categories.available_ask') : undefined,
      }));
  }

  function otherPins(): Pin[] {
    if (layer === 'Photographers')
      return photographers.map((p) => ({
        key: p.id,
        layer,
        coords: p.coords,
        approximate: !p.pinSet,
        mapsUrl: p.mapsUrl,
        title: p.name,
        subtitle: t('map.covers', { join: tJoin(p.regions, ', ') }),
        price: photographerPrice(p),
        image: p.portfolio[0],
        href: `/photographer/${p.id}`,
      }));
    return studios.map((s) => ({
      key: s.id,
      layer,
      coords: s.coords,
      // Only the region's centre until the studio sets its exact spot.
      approximate: !s.pinSet,
      mapsUrl: s.mapsUrl,
      title: s.name,
      subtitle: t('map.text_2', { region: tOpt(s.region), address: s.address }),
      price: s.offersSessions && s.sessionPrice
        ? withLbp(t('price.from', { amount: s.sessionPrice }), s.sessionPrice)
        : s.offersRental && s.rentalPricePerHour
          ? withLbp(t('price.from_hour', { amount: s.rentalPricePerHour }), s.rentalPricePerHour)
          : t('price.ask'),
      image: s.images[0],
      href: `/studio/${s.id}`,
    }));
  }

  return (
    <View style={{ flex: 1 }}>
      {mapStyle ? (
        <Map style={{ flex: 1 }} mapStyle={mapStyle} compass={false} touchPitch={false} onPress={tap.onMapPress}>
          <Camera ref={cameraRef} initialViewState={{ center: LEBANON_CENTER, zoom: ZOOM.lebanon }} />
          {hasLocation ? <NativeUserLocation /> : null}
          {selected?.approximate ? (
            <GeoJSONSource
              id="approximate-area"
              data={circlePolygon(selected.coords.longitude, selected.coords.latitude, selected.layer === 'Photographers' ? 12000 : 1200)}
            >
              <Layer type="fill" id="approximate-area-fill" style={{ fillColor: pinColor(selected.layer), fillOpacity: 0.13 }} />
              <Layer type="line" id="approximate-area-line" style={{ lineColor: pinColor(selected.layer), lineWidth: 1.5 }} />
            </GeoJSONSource>
          ) : null}
          <PinTapLayer
            id="pin-taps"
            pins={pins.map((p) => ({ key: p.key, lng: p.coords.longitude, lat: p.coords.latitude }))}
            onPick={(key, e) => { const p = pins.find((x) => x.key === key); if (p) tap.pick(p, e); }}
          />
          {pins.map((p) => (
            <Marker key={p.key} id={p.key} lngLat={[p.coords.longitude, p.coords.latitude]} anchor="bottom" onPress={(e) => tap.pick(p, e)}>
              <View accessibilityLabel={p.title} style={{ alignItems: 'center' }}>
                <Ionicons name="location" size={selected?.key === p.key ? 40 : 32} color={pinColor(p.layer)} />
              </View>
            </Marker>
          ))}
        </Map>
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.surface }} />
      )}

      <SafeAreaView edges={['top']} style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
          <IconButton icon={dirIcon('arrow-back')} label={t('map.back')} bg={colors.white} onPress={() => router.back()} />
          <Pressable
            onPress={() => setPicker(true)}
            style={{ flex: 1, height: 40, borderRadius: 20, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.lg, gap: spacing.sm }}
          >
            <Ionicons name="location-outline" size={18} color={colors.text} />
            <Text style={font.label}>{townLabel ?? (region ? tOpt(region) : (hasLocation ? t('map.near_me') : t('map.all_of_lebanon')))}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.textMuted} style={{ marginStart: 'auto' }} />
          </Pressable>
          <IconButton icon="diamond-outline" label={t('gems.share_card')} bg={colors.white} onPress={() => router.push('/gems/new')} />
          <IconButton icon="aperture-outline" label={t('photo_map.open')} bg={colors.white} onPress={() => router.push('/photo-map')} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm, padding: spacing.lg, paddingTop: spacing.sm }}>
          {TOP.map((l) =>
            l === 'Places' ? (
              <Chip
                key={l}
                // A picked category shows its name on the Places button.
                label={layer !== 'Places' && isPlaceLayer(layer) ? layerLabel(layer) : layerLabel('Places')}
                icon={isPlaceLayer(layer) ? layerIcon(layer) : layerIcon('Places')}
                selected={isPlaceLayer(layer)}
                // Owner (22 Dec 2026): a small arrow so people know it opens the categories.
                trailingIcon={catsOpen ? 'chevron-up' : 'chevron-down'}
                onPress={() => {
                  setSelected(null);
                  if (!isPlaceLayer(layer)) setLayer('Places');
                  setCatsOpen(!catsOpen);
                }}
              />
            ) : (
              <Chip
                key={l}
                label={layerLabel(l)}
                icon={layerIcon(l)}
                selected={layer === l}
                onPress={() => {
                  setLayer(l);
                  setSelected(null);
                  setCatsOpen(false);
                }}
              />
            ),
          )}
        </ScrollView>
        {catsOpen ? (
          <View
            style={{ marginHorizontal: spacing.lg, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.white, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm }}>
              <Text style={font.h3}>{layerLabel('Places')}</Text>
              <Pressable
                onPress={() => {
                  setLayer('Places');
                  setCatsOpen(false);
                }}
                style={{ marginStart: 'auto' }}
                hitSlop={8}
              >
                <Text style={[font.label, { color: layer === 'Places' ? colors.textMuted : colors.primary }]}>{t('location_details.all')}</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm }}>
              {PLACE_CATS.map((k) => {
                const on = layer === k;
                return (
                  <Pressable
                    key={k}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      setLayer(k);
                      setSelected(null);
                      setCatsOpen(false);
                    }}
                    style={{
                      width: '31.5%', minHeight: 74, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 6,
                      borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.white,
                    }}
                  >
                    <Ionicons name={categoryOf(k).icon} size={24} color={on ? colors.white : colors.primary} />
                    <Text style={[font.small, { color: on ? colors.white : colors.text, textAlign: 'center' }]} numberOfLines={2}>
                      {layerLabel(k)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </SafeAreaView>

      {selected ? (
        <SafeAreaView edges={['bottom']} style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }}>
          <Pressable
            onPress={() => router.push(selected.href as never)}
            style={{
              margin: spacing.lg,
              backgroundColor: colors.white,
              borderRadius: radius.lg,
              padding: spacing.md,
              flexDirection: 'row',
              gap: spacing.md,
              shadowColor: '#000',
              shadowOpacity: 0.15,
              shadowRadius: 12,
              elevation: 6,
            }}
          >
            <Photo uri={selected.image} thumb style={{ width: 88, height: 88, borderRadius: radius.md, backgroundColor: colors.surface }} />
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <Text style={font.h3} numberOfLines={1}>
                {selected.title}
              </Text>
              <Muted>{selected.subtitle}</Muted>
              <Text style={[font.label, { marginTop: 4 }]}>{selected.price}</Text>
              {selected.availability ? <Muted numberOfLines={1}>{selected.availability}</Muted> : null}
              {selected.approximate ? (
                <Muted>{selected.key.startsWith('gem:') ? t('gems.map_approx') : selected.layer === 'Photographers' ? t('map.service_area') : t('map.approximate_area_exact_address_after')}</Muted>
              ) : null}
            </View>
            <Ionicons name={dirIcon('chevron-forward')} size={20} color={colors.textMuted} style={{ alignSelf: 'center' }} />
          </Pressable>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginHorizontal: spacing.lg, marginTop: -spacing.sm, marginBottom: spacing.lg }}>
          {/* Booking is on the page (Book on WhatsApp), never in the app (CLAUDE.md). */}
          {selected.key.startsWith('gem:') ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(selected.href as never)}
              style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8 }}
            >
              <Ionicons name="logo-whatsapp" size={18} color={colors.white} />
              <Text style={[font.label, { color: colors.white }]}>{t('categories.book')}</Text>
            </Pressable>
          )}
          {selected.approximate && !selected.mapsUrl ? null : (
            <Pressable
              accessibilityRole="link"
              onPress={() =>
                void Linking.openURL(selected.mapsUrl ?? directionsUrl({ id: selected.key, lat: selected.coords.latitude, lng: selected.coords.longitude, fixed: true }))
              }
              style={{ flex: 1, height: 44, borderRadius: 22, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8 }}
            >
              <Ionicons name="navigate-outline" size={18} color={colors.text} />
              <Text style={font.label}>{t('map.open_in_google_maps')}</Text>
            </Pressable>
          )}
          </View>
        </SafeAreaView>
      ) : null}

      <RegionPicker visible={picker} title={t('map.show_region')} onPick={goToRegion} onClose={() => setPicker(false)} />
    </View>
  );
}
