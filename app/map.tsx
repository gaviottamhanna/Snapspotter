import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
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

const LEBANON_CENTER: [number, number] = [35.86, 33.87];

/** Owner (12 Dec 2026): villas, apartments and yachts get their own buttons beside Studios. */
type Layer = 'Places' | 'Hidden Gems' | 'Photographers' | 'Studios' | 'Villas' | 'Apartments' | 'Yachts';
// Owner (16 Dec 2026): Hidden Gems from people get their own button, so they do not sit on top of places.
const LAYERS: Layer[] = ['Places', 'Hidden Gems', 'Photographers', 'Studios', 'Villas', 'Apartments', 'Yachts'];
const TYPE_OF: Partial<Record<Layer, PlaceType>> = { Villas: 'Villa', Apartments: 'Apartment', Yachts: 'Yacht' };
const LAYER_ICON: Record<Layer, React.ComponentProps<typeof Ionicons>['name']> = {
  Places: 'image-outline',
  'Hidden Gems': 'diamond-outline',
  Photographers: 'camera-outline',
  Studios: 'business-outline',
  Villas: 'home-outline',
  Apartments: 'bed-outline',
  Yachts: 'boat-outline',
};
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
};

/** Private places that hide their address are shown at a rounded (~1 km) position. */
const blur = (c: Coords): Coords => ({
  latitude: Math.round(c.latitude * 100) / 100,
  longitude: Math.round(c.longitude * 100) / 100,
});

const PIN_COLORS: Record<Layer, string> = {
  Places: colors.green,
  'Hidden Gems': colors.gold,
  Photographers: colors.gold,
  Studios: colors.accent,
  Villas: colors.green,
  Apartments: colors.green,
  Yachts: colors.green,
};

export default function MapScreen() {
  const { places, photographers, studios, track } = useStore();
  useViewSource('map', () => track({ kind: 'feature', source: 'map' }));
  const cameraRef = useRef<CameraRef>(null);
  const mapStyle = useMapStyle(false);
  const [layer, setLayer] = useState<Layer>('Places');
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
    if (layer === 'Places' || TYPE_OF[layer]) return placePins();
    return otherPins();
  }, [layer, places, photographers, studios, sharedGems.data]);

  function placePins(): Pin[] {
      return places.filter((p) => !TYPE_OF[layer] || p.type === TYPE_OF[layer]).map((p) => ({
        key: p.id,
        layer,
        coords: p.exactLocationVisible ? p.coords : blur(p.coords),
        approximate: !p.exactLocationVisible,
        title: placeName(p),
        subtitle: t('map.text', { region: tOpt(p.region), type: tOpt(p.type) }),
        price: formatPrice(p.price),
        image: placeThumb(p.images[0]),
        href: `/place/${p.id}`,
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
              <Layer type="fill" id="approximate-area-fill" style={{ fillColor: PIN_COLORS[selected.layer], fillOpacity: 0.13 }} />
              <Layer type="line" id="approximate-area-line" style={{ lineColor: PIN_COLORS[selected.layer], lineWidth: 1.5 }} />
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
                <Ionicons name="location" size={selected?.key === p.key ? 40 : 32} color={PIN_COLORS[p.layer]} />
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
          {LAYERS.map((l) => (
            <Chip
              key={l}
              label={l}
              icon={LAYER_ICON[l]}
              selected={layer === l}
              onPress={() => {
                setLayer(l);
                setSelected(null);
              }}
            />
          ))}
        </ScrollView>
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
              {selected.approximate ? (
                <Muted>{selected.key.startsWith('gem:') ? t('gems.map_approx') : selected.layer === 'Photographers' ? t('map.service_area') : t('map.approximate_area_exact_address_after')}</Muted>
              ) : null}
            </View>
            <Ionicons name={dirIcon('chevron-forward')} size={20} color={colors.textMuted} style={{ alignSelf: 'center' }} />
          </Pressable>
          {selected.approximate && !selected.mapsUrl ? null : (
            <Pressable
              accessibilityRole="link"
              onPress={() =>
                void Linking.openURL(selected.mapsUrl ?? directionsUrl({ id: selected.key, lat: selected.coords.latitude, lng: selected.coords.longitude, fixed: true }))
              }
              style={{ marginHorizontal: spacing.lg, marginTop: -spacing.sm, marginBottom: spacing.lg, height: 44, borderRadius: 22, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 8 }}
            >
              <Ionicons name="navigate-outline" size={18} color={colors.text} />
              <Text style={font.label}>{t('map.open_in_google_maps')}</Text>
            </Pressable>
          )}
        </SafeAreaView>
      ) : null}

      <RegionPicker visible={picker} title={t('map.show_region')} onPick={goToRegion} onClose={() => setPicker(false)} />
    </View>
  );
}
