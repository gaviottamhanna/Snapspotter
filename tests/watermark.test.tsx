import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen } from '@testing-library/react-native';
import React from 'react';
import { ProtectedPhoto, watermarkText } from '../src/components/Photo';
import { DEMO_CODE, MY_PHOTOGRAPHER_ID } from '../src/store/AppStore';
import { renderStore } from './render';

beforeEach(() => AsyncStorage.clear());

it('a pro picks a watermark and it shows on their portfolio photos', async () => {
  const { result } = await renderStore();
  await act(async () => {
    await result.current.signUp({ fullName: 'Rami Haddad', email: 'rami@example.com', countryCode: '+961', phone: '70123456' });
    await result.current.verify(DEMO_CODE);
  });
  await act(async () => result.current.setRoles(['explorer', 'photographer']));
  await act(async () => result.current.savePhotographer({ displayName: 'Rami Haddad', regions: ['Beirut'], specialties: ['Wedding'] }));
  await act(async () => result.current.submitForReview('photographer'));
  await act(async () => result.current.approve('photographer'));
  const mine = () => result.current.photographers.find((p) => p.id === MY_PHOTOGRAPHER_ID)!;
  expect(mine().watermark).toBe('off');
  await act(async () => result.current.setWatermark('photographer', 'name'));
  expect(mine().watermark).toBe('name');
  expect(watermarkText(mine().watermark, mine().name)).toBe('Rami Haddad');
  expect(watermarkText('snapspotter', 'x')).toBe('SnapSpotter');
  expect(watermarkText('off', 'x')).toBeNull();
});

it('a protected photo has a cover against saving and shows the mark', async () => {
  await render(<ProtectedPhoto uri="https://example.com/a.jpg" watermark="Rami Haddad" style={{ width: 300, height: 200 }} />);
  expect(screen.getByTestId('photo-cover')).toBeTruthy();
  expect(screen.getByText('© Rami Haddad', { includeHiddenElements: true })).toBeTruthy();
});
