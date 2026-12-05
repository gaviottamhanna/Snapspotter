import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import PhotoMap from '../app/photo-map';
import { Providers } from './render';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
// The map itself is native: draw markers as plain views so they can be pressed.
jest.mock('react-native-maps', () => {
  const { View: V } = jest.requireActual('react-native');
  const MapView = ({ children, customMapStyle, initialCamera }: { children: React.ReactNode; customMapStyle: unknown; initialCamera: unknown }) => (
    <V testID="map" accessibilityHint={JSON.stringify({ customMapStyle, initialCamera })}>
      {children}
    </V>
  );
  const Marker = ({ children, onPress, accessibilityLabel }: { children: React.ReactNode; onPress: (e: { stopPropagation: () => void }) => void; accessibilityLabel: string }) => (
    <V accessibilityLabel={accessibilityLabel} onTouchEnd={() => onPress({ stopPropagation: () => {} })}>
      {children}
    </V>
  );
  return { __esModule: true, default: MapView, Marker, PROVIDER_GOOGLE: 'google' };
});

const mockPlaces = [
  { id: 's1', name: 'Light Room', address: 'Jounieh', rating: 4.8, ratingCount: 20, lat: 33.98, lng: 35.62, category: 'studio', mapsUrl: null },
  { id: 'p1', name: 'Rami Photo', address: 'Beirut', rating: null, ratingCount: 0, lat: 33.89, lng: 35.5, category: 'photographer', mapsUrl: null },
  { id: 'h1', name: 'Baalbek Temples', address: 'Baalbek', rating: 4.9, ratingCount: 9000, lat: 34.006, lng: 36.204, category: 'heritage', mapsUrl: 'https://maps.google.com/?cid=9' },
];
jest.mock('../src/lib/photoMap', () => ({
  ...jest.requireActual('../src/lib/photoMap'),
  fetchPhotoMap: () => Promise.resolve({ places: mockPlaces, fetchedAt: 0 }),
}));

it('shows only the three kinds, filters them, and opens directions from a marker', async () => {
  await render(<PhotoMap />, { wrapper: Providers });
  await waitFor(() => expect(screen.getByText('All (3)')).toBeTruthy());
  // Lebanon center, zoom 8, Google's points of interest hidden.
  const setup = JSON.parse(screen.getByTestId('map').props.accessibilityHint);
  expect(setup.initialCamera).toMatchObject({ center: { latitude: 33.8547, longitude: 35.8623 }, zoom: 8 });
  expect(setup.customMapStyle).toEqual([{ featureType: 'poi', stylers: [{ visibility: 'off' }] }]);

  expect(screen.getByText('Studios (1)')).toBeTruthy();
  await fireEvent.press(screen.getByText('Heritage (1)'));
  expect(screen.queryByLabelText('Light Room, Photography studio')).toBeNull();
  const marker = screen.getByLabelText('Baalbek Temples, Heritage / historical site');
  await fireEvent(marker, 'touchEnd');
  expect(screen.getByText('Baalbek')).toBeTruthy();
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await fireEvent.press(screen.getByText('Get directions'));
  expect(open).toHaveBeenCalledWith('https://www.google.com/maps/dir/?api=1&destination=34.006,36.204&destination_place_id=h1');
});
