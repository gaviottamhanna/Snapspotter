import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import { Linking } from 'react-native';
import Help from '../app/help';
import { supportContacts } from '../src/lib/support';

describe('Help and contact', () => {
  it('uses the contacts from the database, else the built-in ones', () => {
    expect(supportContacts({ email: 'help@example.com', whatsapp: '70 123 456' })).toEqual({ email: 'help@example.com', whatsapp: '96170123456' });
    expect(supportContacts(null).email).toBe('support@snapspotter.app');
  });

  it('shows the FAQ and opens an email to support', async () => {
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(
      <QueryClientProvider client={new QueryClient()}>
        <Help />
      </QueryClientProvider>,
    );
    await fireEvent.press(screen.getByText('How do I book a photographer, studio or place?'));
    expect(screen.getByText(/tap "Book on WhatsApp"/)).toBeTruthy();
    await fireEvent.press(screen.getByText('Email us'));
    expect((Linking.openURL as jest.Mock).mock.calls[0][0]).toMatch(/^mailto:support@snapspotter\.app\?subject=/);
  });
});
