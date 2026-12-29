/**
 * The map on the website. Same component names as @maplibre/maplibre-react-native, so the app's own
 * map screens (../app/map.tsx, ../app/photo-map.tsx) run unchanged in the browser with MapLibre GL JS.
 * The library is a separate file (public/vendor/maplibre), loaded only when a map opens.
 */
import React, { createContext, useContext, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';
import { say } from './strings';

/* eslint-disable @typescript-eslint/no-explicit-any */
type GL = any;
let loading: Promise<GL> | null = null;

function loadLibrary(): Promise<GL> {
  const w = window as any;
  if (w.maplibregl) return Promise.resolve(w.maplibregl);
  loading ??= new Promise<GL>((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/vendor/maplibre/maplibre-gl.css';
    document.head.appendChild(css);
    // Zoom buttons stay above the card that opens at the bottom of the map on a phone.
    const own = document.createElement('style');
    own.textContent = '@media(max-width:899px){.maplibregl-ctrl-bottom-right .maplibregl-ctrl-group{margin-bottom:190px}}';
    document.head.appendChild(own);
    window.addEventListener('maplibre-ready', () => resolve(w.maplibregl), { once: true });
    const js = document.createElement('script');
    js.type = 'module';
    js.src = '/vendor/maplibre/load.js';
    js.onerror = () => {
      loading = null; // the next visit tries again
      reject(new Error('map library'));
    };
    document.head.appendChild(js);
  });
  return loading;
}

type Ctx = { gl: GL; map: GL };
const MapCtx = createContext<Ctx | null>(null);
/** The camera is placed when the map is made, before its children draw. */
type View0 = { center: [number, number]; zoom: number };

type MapProps = {
  style?: StyleProp<ViewStyle>;
  mapStyle: any;
  onPress?: (e: any) => void;
  children?: React.ReactNode;
  testID?: string;
  compass?: boolean;
  touchPitch?: boolean;
};

export function Map({ style, mapStyle, onPress, children }: MapProps) {
  const box = useRef<React.ComponentRef<typeof View>>(null);
  const [ctx, setCtx] = useState<Ctx | null>(null);
  const [failed, setFailed] = useState(false);
  const press = useRef(onPress);
  press.current = onPress;
  const start = findCamera(children);

  useEffect(() => {
    let map: GL;
    let dead = false;
    loadLibrary()
      .then((gl) => {
        if (dead) return;
        map = new gl.Map({
          container: box.current as unknown as HTMLElement,
          style: mapStyle,
          center: start?.center ?? [35.86, 33.87],
          // Phone map zoom levels are one lower for the same view on a wide screen.
          zoom: (start?.zoom ?? 7) + 0.6,
          pitchWithRotate: false,
          dragRotate: false,
          attributionControl: { compact: true },
        });
        map.touchZoomRotate.disableRotation();
        map.addControl(new gl.NavigationControl({ showCompass: false }), 'bottom-right');
        map.on('click', (e: any) => press.current?.(e));
        map.on('load', () => !dead && setCtx({ gl, map }));
      })
      .catch(() => !dead && setFailed(true));
    return () => {
      dead = true;
      map?.remove();
    };
    // The style and the first view only count when the map opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={[style, { direction: 'ltr' } as object]}>
      <View ref={box} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
      {ctx ? <MapCtx.Provider value={ctx}>{children}</MapCtx.Provider> : null}
      {ctx ? null : (
        <View pointerEvents="none" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          {failed ? <div style={{ fontFamily: 'inherit', color: '#6B6B78' }}>{say('map_failed')}</div> : <ActivityIndicator color="#2F7F33" />}
        </View>
      )}
    </View>
  );
}

function findCamera(children: React.ReactNode): View0 | undefined {
  let found: View0 | undefined;
  React.Children.forEach(children, (c) => {
    if (React.isValidElement(c) && c.type === Camera) found = (c.props as { initialViewState?: View0 }).initialViewState;
  });
  return found;
}

export type CameraRef = { flyTo: (o: { center: [number, number]; zoom?: number; duration?: number }) => void };
export function Camera({ ref }: { ref?: React.Ref<CameraRef>; initialViewState?: View0 }) {
  const { map } = useContext(MapCtx)!;
  useImperativeHandle(ref, () => ({ flyTo: (o) => map.flyTo({ ...o, zoom: o.zoom == null ? undefined : o.zoom + 0.6 }) }), [map]);
  return null;
}

type MarkerProps = {
  id?: string;
  lngLat: [number, number];
  anchor?: string;
  onPress?: (e: any) => void;
  accessibilityLabel?: string;
  children?: React.ReactNode;
};

export function Marker({ lngLat, anchor = 'center', onPress, accessibilityLabel, children }: MarkerProps) {
  const { gl, map } = useContext(MapCtx)!;
  const [el] = useState(() => document.createElement('div'));
  const press = useRef(onPress);
  press.current = onPress;
  const [lng, lat] = lngLat;
  useEffect(() => {
    const marker = new gl.Marker({ element: el, anchor }).setLngLat([lng, lat]).addTo(map);
    return () => marker.remove();
  }, [gl, map, el, anchor, lng, lat]);
  useEffect(() => {
    const click = (e: Event) => {
      e.stopPropagation();
      press.current?.(e);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') click(e);
    };
    el.style.cursor = 'pointer';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    if (accessibilityLabel) el.setAttribute('aria-label', accessibilityLabel);
    el.addEventListener('click', click);
    el.addEventListener('keydown', key);
    return () => {
      el.removeEventListener('click', click);
      el.removeEventListener('keydown', key);
    };
  }, [el, accessibilityLabel]);
  return createPortal(children, el);
}

const SourceCtx = createContext<string>('');

export function GeoJSONSource({ id, data, children }: { id: string; data: any; children?: React.ReactNode; hitbox?: unknown; onPress?: (e: any) => void }) {
  const { map } = useContext(MapCtx)!;
  const [ready, setReady] = useState(false);
  useEffect(() => {
    map.addSource(id, { type: 'geojson', data });
    setReady(true);
    return () => {
      // The whole map may already be gone when the page closes.
      if (!map.style) return;
      for (const l of map.getStyle()?.layers ?? []) if (l.source === id) map.removeLayer(l.id);
      if (map.getSource(id)) map.removeSource(id);
    };
    // Later data goes through setData below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, id]);
  useEffect(() => {
    if (ready) map.getSource(id)?.setData(data);
  }, [ready, map, id, data]);
  // Presses are handled by the markers themselves: in a browser they always get the click, so the
  // app's extra invisible tap layer (needed on Android) is not used here.
  return ready ? <SourceCtx.Provider value={id}>{children}</SourceCtx.Provider> : null;
}

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

export function Layer({ id, type, style }: { id: string; type: string; style?: Record<string, unknown> }) {
  const { map } = useContext(MapCtx)!;
  const source = useContext(SourceCtx);
  const paint = JSON.stringify(style ?? {});
  useEffect(() => {
    const values = Object.fromEntries(Object.entries(JSON.parse(paint)).map(([k, v]) => [kebab(k), v]));
    if (!map.getLayer(id)) map.addLayer({ id, type, source, paint: values });
    else for (const [k, v] of Object.entries(values)) map.setPaintProperty(id, k, v);
  }, [map, id, type, source, paint]);
  return null;
}

/** The blue "you are here" dot; the map screen asks for permission first. */
export function NativeUserLocation() {
  const [pos, setPos] = useState<[number, number] | null>(null);
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watch = navigator.geolocation.watchPosition((p) => setPos([p.coords.longitude, p.coords.latitude]), () => {}, { maximumAge: 30_000 });
    return () => navigator.geolocation.clearWatch(watch);
  }, []);
  if (!pos) return null;
  return (
    <Marker lngLat={pos} accessibilityLabel={say('you_are_here')}>
      <div style={{ width: 16, height: 16, borderRadius: 8, background: '#3B6FD8', border: '3px solid #fff', boxShadow: '0 1px 6px rgba(0,0,0,.35)' }} />
    </Marker>
  );
}

export type StyleSpecification = any;
