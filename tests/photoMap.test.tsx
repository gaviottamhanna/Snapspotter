import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import PhotoMap from '../app/photo-map';
import { Providers } from './render';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
// The map itself is native: draw markers as plain views so they can be pressed.
jest.mock('@maplibre/maplibre-react-native', () => {
  const { View: V } = jest.requireActual('react-native');
  const Map = ({ children, mapStyle }: { children: React.ReactNode; mapStyle: unknown }) => (
    <V testID="map" accessibilityHint={JSON.stringify({ mapStyle })}>
      {children}
    </V>
  );
  const Camera = ({ initialViewState }: { initialViewState: unknown }) => <V testID="camera" accessibilityHint={JSON.stringify(initialViewState)} />;
  const Marker = ({ children, onPress, accessibilityLabel }: { children: React.ReactNode; onPress: () => void; accessibilityLabel: string }) => (
    <V accessibilityLabel={accessibilityLabel} onTouchEnd={() => onPress()}>
      {children}
    </V>
  );
  // The invisible tap area on each pin (PinTapLayer): not drawn in tests.
  const GeoJSONSource = ({ children }: { children?: React.ReactNode }) => <V>{children}</V>;
  const Layer = () => null;
  return { __esModule: true, Map, Camera, Marker, GeoJSONSource, Layer };
});
// The free map's style, as downloaded: one point-of-interest layer and one label layer.
const mockStyle = {
  version: 8,
  layers: [
    { id: 'poi_r1', type: 'symbol', 'source-layer': 'poi', layout: { 'text-field': '{name}' } },
    { id: 'place_city', type: 'symbol', 'source-layer': 'place', layout: { 'text-field': ['get', 'name:latin'] } },
  ],
};
global.fetch = jest.fn(() => Promise.resolve({ ok: true, json: () => Promise.resolve(mockStyle) })) as unknown as typeof fetch;

const mockPlaces = [
  { id: 's1', name: 'Light Room', address: 'Jounieh', rating: 4.8, ratingCount: 20, lat: 33.98, lng: 35.62, category: 'studio', mapsUrl: null },
  { id: 'p1', name: 'Rami Photo', address: 'Beirut', rating: null, ratingCount: 0, lat: 33.89, lng: 35.5, category: 'photographer', mapsUrl: null },
  { id: 'h1', name: 'Mseilha Fort', address: 'Batroun', rating: 4.6, ratingCount: 900, lat: 34.271, lng: 35.684, category: 'heritage', mapsUrl: 'https://maps.google.com/?cid=9' },
  // The same temples as our own Baalbek pin: shown once, not twice.
  { id: 'h2', name: 'Baalbek Temples', address: 'Baalbek', rating: 4.9, ratingCount: 9000, lat: 34.006, lng: 36.204, category: 'heritage', mapsUrl: null },
];
let mockFetch: () => Promise<unknown> = () => Promise.resolve({ places: mockPlaces, fetchedAt: 0 });
jest.mock('../src/lib/photoMap', () => ({
  ...jest.requireActual('../src/lib/photoMap'),
  fetchPhotoMap: () => mockFetch(),
}));

it('shows only the three kinds, filters them, and opens directions from a marker', async () => {
  await render(<PhotoMap />, { wrapper: Providers });
  // 8 heritage sites of our own + studio + photographer + Mseilha (Google's Baalbek is merged).
  await waitFor(() => expect(screen.getByText('All (11)')).toBeTruthy());
  expect(screen.queryByLabelText('Baalbek Temples, Heritage / historical site')).toBeNull();
  // Lebanon center; the map's own points of interest removed, labels in the app's language.
  expect(JSON.parse(screen.getByTestId('camera').props.accessibilityHint)).toEqual({ center: [35.8623, 33.8547], zoom: 7 });
  const { mapStyle } = JSON.parse(screen.getByTestId('map').props.accessibilityHint);
  expect(mapStyle.layers.map((l: { id: string }) => l.id)).toEqual(['place_city']);
  expect(mapStyle.layers[0].layout['text-field'][0]).toBe('coalesce');

  expect(screen.getByText('Studios (1)')).toBeTruthy();
  await fireEvent.press(screen.getByText('Heritage (9)'));
  expect(screen.queryByLabelText('Light Room, Photography studio')).toBeNull();
  const marker = screen.getByLabelText('Mseilha Fort, Heritage / historical site');
  await fireEvent(marker, 'touchEnd');
  expect(screen.getByText('Batroun')).toBeTruthy();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await fireEvent.press(screen.getByText('Get directions'));
  expect(open).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=34.271,35.684&destination_place_id=h1');

  // One of our own sites: directions by position only.
  await fireEvent(screen.getByLabelText('Jeita Grotto, Heritage / historical site'), 'touchEnd');
  await fireEvent.press(screen.getByText('Get directions'));
  expect(open).toHaveBeenLastCalledWith('https://www.google.com/maps/dir/?api=1&destination=33.9436,35.6414');
});

it('without the Google Places key: says so, and still shows the 8 heritage sites', async () => {
  const { PhotoMapError } = jest.requireActual('../src/lib/photoMap');
  mockFetch = () => Promise.reject(new PhotoMapError('NO_KEY'));
  await render(<PhotoMap />, { wrapper: Providers });
  await waitFor(() => expect(screen.getByText('Studios and photographers can\'t be shown yet: the Google Places key is missing.')).toBeTruthy());
  expect(screen.getByText('The 8 main heritage sites are still on the map.')).toBeTruthy();
  expect(screen.getByText('All (8)')).toBeTruthy();
  expect(screen.getByText('Studios (0)')).toBeTruthy();
  for (const name of ['Baalbek', 'Byblos', 'Tyre', 'Anjar', 'Beiteddine', 'Qadisha Valley', 'Saida Sea Castle', 'Jeita Grotto']) {
    expect(screen.getByLabelText(`${name}, Heritage / historical site`)).toBeTruthy();
  }
});
