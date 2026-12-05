import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

beforeEach(() => AsyncStorage.clear());

it('only an admin switches the automatic photo check on', async () => {
  const { result } = await renderStore();
  await act(async () => result.current.setPhotoModeration(true)); // signed out: ignored
  expect(await result.current.photoModerationOn()).toBe(false);
  await act(async () => {
    await result.current.signUp({ fullName: 'Ada', email: 'ada@example.com', countryCode: '+961', phone: '70111444' });
    await result.current.verify(DEMO_CODE);
  });
  await act(async () => result.current.setPhotoModeration(true));
  expect(await result.current.photoModerationOn()).toBe(true);
  expect(await result.current.adminPhotoQueue()).toEqual([]); // no server check in demo mode
});
