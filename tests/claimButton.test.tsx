import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { ClaimThisPage } from '../src/components/ClaimThisPage';
import * as remote from '../src/lib/remote';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));

it('"This is my business" opens the claim screen for that page', async () => {
  const code = jest.spyOn(remote, 'claimCodeForPage').mockResolvedValue('abc123');
  await render(<ClaimThisPage kind="studio" id="st-9" />);
  expect(screen.getByText('Is this your business?')).toBeTruthy();
  await fireEvent.press(screen.getByText('This is my business – claim this page'));
  await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/claim/abc123'));
  expect(code).toHaveBeenCalledWith('studio', 'st-9');
  code.mockRestore();
});
