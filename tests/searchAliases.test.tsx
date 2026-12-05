import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import Search from '../app/search';
import { matchesQuery } from '../src/lib/searchText';
import { DEMO_CODE } from '../src/store/AppStore';
import { Providers, renderStore } from './render';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useFocusEffect: () => {} }));

beforeEach(() => AsyncStorage.clear());

describe('smarter search', () => {
  it('an admin adds a name; search then understands it', async () => {
    const { result } = await renderStore();
    await act(async () => {
      expect((await result.current.addSearchAlias('Pigeon Rocks', 'raouche')).ok).toBe(false); // signed out
    });
    await act(async () => {
      await result.current.signUp({ fullName: 'Ada', email: 'ada@example.com', countryCode: '+961', phone: '70111444' });
      await result.current.verify(DEMO_CODE);
    });
    expect(matchesQuery('Raouche Rocks Viewpoint', 'صخرة الروشة')).toBe(false);
    await act(async () => {
      expect((await result.current.addSearchAlias('صخرة الروشة', 'Raouche')).ok).toBe(true);
    });
    await act(async () => {
      const again = await result.current.addSearchAlias('صخره الروشه', 'raouche');
      expect(again.ok).toBe(false); // same name once Arabic letters are evened out
      expect((await result.current.addSearchAlias('jbeil', 'byblos')).ok).toBe(false); // built in already
    });
    expect(matchesQuery('Raouche Rocks Viewpoint', 'صخرة الروشة')).toBe(true);
    const id = result.current.searchAliases[0].id;
    await act(async () => result.current.deleteSearchAlias(id));
    expect(matchesQuery('Raouche Rocks Viewpoint', 'صخرة الروشة')).toBe(false);
  });

  it('the Search screen finds places with a typo or Arabizi', async () => {
    await render(
      <Providers>
        <Search />
      </Providers>,
    );
    const input = await screen.findByPlaceholderText(/rooftop/i);
    await fireEvent.changeText(input, 'batroon');
    expect(await screen.findByText('Batroun Seaside Villa')).toBeTruthy();
    await fireEvent.changeText(input, 'ra2ouche');
    expect(await screen.findByText('Raouche Rocks Viewpoint')).toBeTruthy();
  });
});
