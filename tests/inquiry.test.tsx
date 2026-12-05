import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

describe('inquiries', () => {
  it('sending an inquiry opens a chat with a readable first message, and nothing is "booked"', async () => {
    const { result } = await renderStore();
    await act(async () => {
      await result.current.signUp({ fullName: 'Lea', email: 'lea@example.com', countryCode: '+961', phone: '70111222' });
      await result.current.verify(DEMO_CODE);
    });
    const p = result.current.photographers[0];
    let id = '';
    await act(async () => {
      id = result.current.createRequest({
        kind: 'photographer',
        targetId: p.id,
        targetName: p.name,
        targetImage: '',
        serviceType: 'Portrait',
        date: '2026-12-20',
        time: '16:00',
        durationHours: 2,
        people: 3,
        notes: 'Sunset at Raouche',
      });
    });
    const r = result.current.requests.find((x) => x.id === id)!;
    const conv = result.current.conversations.find((c) => c.id === r.conversationId)!;
    const text = conv.messages[0].text;
    expect(text).toContain('Portrait');
    expect(text).toContain('Sunset at Raouche');
    expect(text).not.toMatch(/New request/);
    expect(result.current).not.toHaveProperty('sendOffer');
    expect(result.current).not.toHaveProperty('setRequestStatus');
  });
});
