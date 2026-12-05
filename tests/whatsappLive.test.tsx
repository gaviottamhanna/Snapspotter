import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';
import { Alert, Linking } from 'react-native';

// With the server on, numbers are private: they are asked for only when tapped.
jest.mock('../src/lib/supabase', () => ({ backendEnabled: true, supabase: null }));
const mockReveal = jest.fn();
jest.mock('../src/lib/remote', () => ({ revealContact: (...a: unknown[]) => mockReveal(...a) }));

import { WhatsAppButton } from '../src/components/contact';

describe('WhatsApp button with private numbers', () => {
  beforeEach(() => {
    jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockReveal.mockReset();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('fetches the number on tap, then opens WhatsApp', async () => {
    mockReveal.mockResolvedValue({ ok: true, whatsapp: '96171000000' });
    await render(<WhatsAppButton page={{ kind: 'studio', id: 's9', hasWhatsapp: true }} message="Hi" />);
    await fireEvent.press(screen.getByRole('button'));
    await waitFor(() => expect(Linking.openURL).toHaveBeenCalled());
    expect(mockReveal).toHaveBeenCalledWith('studio', 's9', 'whatsapp');
    expect((Linking.openURL as jest.Mock).mock.calls[0][0]).toMatch(/^https:\/\/wa\.me\/96171000000/);
  });

  it('explains why when the number is refused (blocked user)', async () => {
    mockReveal.mockResolvedValue({ ok: false, error: 'BLOCKED' });
    await render(<WhatsAppButton page={{ kind: 'photographer', id: 'ph9', hasWhatsapp: true }} message="Hi" />);
    await fireEvent.press(screen.getByRole('button'));
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(Linking.openURL).not.toHaveBeenCalled();
  });
});
