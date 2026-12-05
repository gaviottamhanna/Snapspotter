import { act } from '@testing-library/react-native';
import { DEMO_CODE } from '../src/store/AppStore';
import { renderStore } from './render';

describe('visitor info set by an admin', () => {
  it('shows on the place, and an empty field removes it', async () => {
    const { result } = await renderStore();
    const id = result.current.places[0].id;
    // Signed out: not an admin, nothing changes.
    await act(async () => {
      expect((await result.current.setPlaceInfo(id, { warning: 'x' })).ok).toBe(false);
    });
    await act(async () => {
      await result.current.signUp({ fullName: 'Ada', email: 'ada@example.com', countryCode: '+961', phone: '70111444' });
      await result.current.verify(DEMO_CODE);
    });
    await act(async () => {
      const res = await result.current.setPlaceInfo(id, { bestTime: 'Golden hour', crowd: 'busy', warning: 'Army checkpoint nearby: no photos of it', warningAr: 'حاجز للجيش قريب' });
      expect(res.ok).toBe(true);
    });
    let p = result.current.places.find((x) => x.id === id)!;
    expect(p.bestTime).toBe('Golden hour');
    expect(p.crowd).toBe('busy');
    expect(p.warningAr).toBe('حاجز للجيش قريب');
    await act(async () => {
      await result.current.setPlaceInfo(id, { bestTime: 'Golden hour' });
    });
    p = result.current.places.find((x) => x.id === id)!;
    expect(p.warning).toBeUndefined();
    expect(p.crowd).toBeUndefined();
  });
});
