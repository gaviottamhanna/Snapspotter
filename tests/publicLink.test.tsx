import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen } from '@testing-library/react-native';
import React from 'react';
import PublicLink from '../app/p/[slug]';
import { PHOTOGRAPHERS, PLACES } from '../src/data/mock';
import { placeLink, profileLink } from '../src/lib/shootDetails';
import { Providers } from './render';

let mockSlug = '';
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ slug: mockSlug }),
  Redirect: ({ href }: { href: string }) => {
    const { Text: T } = jest.requireActual('react-native');
    return <T>{`redirect:${href}`}</T>;
  },
}));

beforeEach(() => AsyncStorage.clear());

it('snapspotter.app/p/<slug> opens the page in the app', async () => {
  const p = PHOTOGRAPHERS[0];
  expect(p.slug).toBeTruthy();
  mockSlug = p.slug!.toUpperCase(); // links are not case-sensitive
  await render(
    <Providers>
      <PublicLink />
    </Providers>,
  );
  expect(await screen.findByText(`redirect:/photographer/${p.id}`)).toBeTruthy();
});

it('an unknown link says so', async () => {
  mockSlug = 'nobody-here';
  await render(
    <Providers>
      <PublicLink />
    </Providers>,
  );
  expect(await screen.findByText('Page not found')).toBeTruthy();
});

it('shared links use the short form', () => {
  expect(profileLink('photographer', 'ph-1', 'rami-haddad')).toBe('https://snapspotter.app/p/rami-haddad');
  expect(profileLink('studio', 'st-1')).toBe('https://snapspotter.app/studio/st-1');
  expect(placeLink(PLACES[0])).toBe(`https://snapspotter.app/place/${PLACES[0].slug}`);
});
