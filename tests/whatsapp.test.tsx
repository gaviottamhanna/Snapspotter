import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import { InstagramButton, WhatsAppButton } from '../src/components/contact';

describe('Book on WhatsApp button', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('opens WhatsApp with the number and the prepared message', async () => {
    await render(<WhatsAppButton page={{ kind: 'photographer', id: 'ph1', whatsapp: '96170123456' }} message="Hi, I found you on SnapSpotter" />);
    await fireEvent.press(screen.getByRole('button'));
    await waitFor(() => expect(Linking.openURL).toHaveBeenCalledTimes(1));
    const url = (Linking.openURL as jest.Mock).mock.calls[0][0] as string;
    expect(url).toMatch(/^https:\/\/wa\.me\/96170123456\?text=/);
    expect(decodeURIComponent(url.split('text=')[1])).toBe('Hi, I found you on SnapSpotter');
  });

  it('is hidden when the page has no WhatsApp number', async () => {
    await render(<WhatsAppButton page={{ kind: 'place', id: 'p1' }} message="Hi" />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('opens the Instagram app, or the website when the app is missing', async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('no app'));
    await render(<InstagramButton page={{ kind: 'studio', id: 's1', instagram: 'gaviottastudios' }} />);
    await fireEvent.press(screen.getByRole('link'));
    await waitFor(() => expect(Linking.openURL).toHaveBeenLastCalledWith('https://instagram.com/gaviottastudios'));
    expect((Linking.openURL as jest.Mock).mock.calls[0][0]).toBe('instagram://user?username=gaviottastudios');
  });
});
