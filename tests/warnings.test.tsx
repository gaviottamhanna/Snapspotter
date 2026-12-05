import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { MILITARY_NOTICE_KEY, MilitaryNotice } from '../src/components/MilitaryNotice';
import { ShareShoot } from '../src/components/ShareShoot';
import { WarningPresets } from '../src/components/WarningPresets';
import { shootMessage } from '../src/lib/shootDetails';
import { Providers } from './render';

beforeEach(() => AsyncStorage.clear());

it('a preset fills the English and Arabic warnings together', async () => {
  const onChange = jest.fn();
  await render(<WarningPresets en="" ar="" onChange={onChange} />);
  await fireEvent.press(screen.getByText('Drone requires permission'));
  expect(onChange).toHaveBeenCalledWith('Drone requires permission', 'الطائرة المسيّرة تحتاج إلى إذن');
});

it('share shoot details sends name, link, place and time', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await render(
    <Providers>
      <ShareShoot kind="photographer" id="ph-1" name="Rami Haddad" />
    </Providers>,
  );
  await fireEvent.press(await screen.findByText('Share shoot details'));
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Byblos Old Port'), 'Byblos Old Port');
  await fireEvent.changeText(screen.getByPlaceholderText('e.g. Saturday 5 pm'), 'Saturday 5 pm');
  await fireEvent.press(screen.getByText('Send on WhatsApp'));
  const url = decodeURIComponent(String(open.mock.calls[0][0]));
  expect(url).toContain('https://wa.me/?text=');
  expect(url).toContain('Rami Haddad');
  expect(url).toContain('https://snapspotter.app/photographer/ph-1');
  expect(url).toContain('Where: Byblos Old Port');
  expect(url).toContain('When: Saturday 5 pm');
  expect(shootMessage({ kind: 'studio', id: 's1', name: 'Studio X' })).toBe('I have a photo shoot at Studio X (studio on SnapSpotter):\nhttps://snapspotter.app/studio/s1');
  open.mockRestore();
});

it('the military-sites notice shows once', async () => {
  const first = await render(<MilitaryNotice />);
  await fireEvent.press(await screen.findByText('I understand'));
  expect(await AsyncStorage.getItem(MILITARY_NOTICE_KEY)).toBe('1');
  await first.unmount();
  const second = await render(<MilitaryNotice />);
  await act(async () => {});
  expect(screen.queryByText('I understand')).toBeNull();
  await second.unmount();
});
