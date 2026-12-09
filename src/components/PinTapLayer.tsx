import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import React, { useMemo, useRef } from 'react';

/**
 * Map pins and taps (owner, 9 Dec 2026: "بس تكبس على النقطة الخضرا يفتحلا شو هيدا").
 * On Android a tap on a pin also reached the map, and the map's own tap closed the card at once.
 * usePinTap stops that; PinTapLayer adds an invisible tap area on each pin head, so a tap that the
 * pin itself misses still opens it.
 */
export function usePinTap<T>(setSelected: (p: T | null) => void) {
  const last = useRef(0);
  return useMemo(() => ({
    pick: (p: T, e?: { stopPropagation?: () => void }) => {
      e?.stopPropagation?.();
      last.current = Date.now();
      setSelected(p);
    },
    onMapPress: () => {
      if (Date.now() - last.current < 500) return;
      setSelected(null);
    },
  }), [setSelected]);
}

type TapPin = { key: string; lng: number; lat: number };

export function PinTapLayer({ id, pins, onPick, raise = 18 }: { id: string; pins: TapPin[]; onPick: (key: string, e: { stopPropagation?: () => void }) => void; raise?: number }) {
  const data = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: 'FeatureCollection',
    features: pins.map((p) => ({ type: 'Feature', properties: { key: p.key }, geometry: { type: 'Point', coordinates: [p.lng, p.lat] } })),
  }), [pins]);
  return (
    <GeoJSONSource
      id={id}
      data={data}
      hitbox={{ top: 10, bottom: 10, left: 10, right: 10 }}
      onPress={(e) => {
        const key = e.nativeEvent.features?.[0]?.properties?.key;
        if (typeof key === 'string') onPick(key, e);
      }}
    >
      <Layer type="circle" id={`${id}-tap`} style={{ circleRadius: 20, circleOpacity: 0.01, circleColor: '#000000', circleTranslate: [0, -raise] }} />
    </GeoJSONSource>
  );
}
