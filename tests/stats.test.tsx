import { act } from '@testing-library/react-native';
import { MY_PHOTOGRAPHER_ID } from '../src/store/AppStore';
import { renderStore } from './render';

describe('page statistics (demo)', () => {
  it('gives one bar per day and totals that grow with the period', async () => {
    const { result } = await renderStore();
    let week: Awaited<ReturnType<typeof result.current.pageStats>> | undefined;
    let quarter: typeof week;
    await act(async () => {
      week = await result.current.pageStats('photographer', MY_PHOTOGRAPHER_ID, 7);
      quarter = await result.current.pageStats('photographer', MY_PHOTOGRAPHER_ID, 90);
    });
    expect(week!.daily).toHaveLength(7);
    expect(quarter!.daily).toHaveLength(90);
    expect(quarter!.views).toBeGreaterThanOrEqual(week!.views);
    expect(week!.visitors).toBeLessThanOrEqual(week!.views);
    for (const d of quarter!.daily) expect(d.day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
