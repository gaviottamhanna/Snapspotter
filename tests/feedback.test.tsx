import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Alert } from 'react-native';
import Feedback from '../app/feedback';
import { DEMO_CODE } from '../src/store/AppStore';
import { Providers, renderStore } from './render';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));

beforeEach(() => AsyncStorage.clear());

it('a signed-in user sends feedback; an admin reads it and marks it done', async () => {
  const { result } = await renderStore();
  let res = await result.current.sendFeedback({ kind: 'bug', message: 'Map is slow' });
  expect(res.ok).toBe(false); // signed out
  await act(async () => {
    await result.current.signUp({ fullName: 'Ada', email: 'ada@example.com', countryCode: '+961', phone: '70111444' });
    await result.current.verify(DEMO_CODE);
  });
  expect((await result.current.sendFeedback({ kind: 'bug', message: '  ' })).ok).toBe(false);
  await act(async () => {
    res = await result.current.sendFeedback({ kind: 'bug', message: 'Map is slow in Zahle', appVersion: '1.0.0 (1)', platform: 'ios 18' });
  });
  expect(res.ok).toBe(true);
  const list = await result.current.adminFeedback('new');
  expect(list[0]).toMatchObject({ kind: 'bug', message: 'Map is slow in Zahle', email: 'ada@example.com', platform: 'ios 18' });
  await act(async () => result.current.adminSetFeedbackStatus(list[0].id, 'done'));
  expect(await result.current.adminFeedback('new')).toEqual([]);
  expect(await result.current.adminFeedback('done')).toHaveLength(1);
});

it('the screen sends the message with the app version', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(
    <Providers>
      <Feedback />
    </Providers>,
  );
  await fireEvent.press(await screen.findByText('Idea'));
  await fireEvent.changeText(screen.getByPlaceholderText('Your idea or comment'), 'Add a sunset filter');
  expect(screen.getByText(/^Sent with: app/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Send'));
  // Signed out in this test: it offers email instead.
  expect(alert).toHaveBeenCalledWith('Not sent', expect.stringMatching(/Sign in/), expect.any(Array));
  alert.mockRestore();
});
