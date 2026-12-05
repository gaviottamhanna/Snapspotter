import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { reloadAppAsync } from 'expo';
import React from 'react';
import { I18nManager } from 'react-native';
import { LanguageSwitch } from '../src/components/LanguageSwitch';
import { Providers } from './render';

describe('language switch', () => {
  it('saves Arabic, turns on right-to-left and restarts the app', async () => {
    const forceRTL = jest.spyOn(I18nManager, 'forceRTL').mockImplementation(() => {});
    await render(
      <Providers>
        <LanguageSwitch />
      </Providers>,
    );
    await fireEvent.press(screen.getByText('العربية'));
    await waitFor(() => expect(reloadAppAsync).toHaveBeenCalled());
    expect(forceRTL).toHaveBeenCalledWith(true);
    expect(await AsyncStorage.getItem('snapspotter-language')).toBe('ar');
  });

  it('does nothing when the current language is chosen again', async () => {
    (reloadAppAsync as jest.Mock).mockClear();
    await render(
      <Providers>
        <LanguageSwitch />
      </Providers>,
    );
    await fireEvent.press(screen.getByText('English'));
    expect(reloadAppAsync).not.toHaveBeenCalled();
  });
});
