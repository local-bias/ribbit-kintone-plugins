import { describe, expect, it, vi } from 'vitest';

vi.mock('./global', () => ({ PLUGIN_ID: 'test-plugin' }));

const { isConditionShownInView } = await import('./plugin');

describe('isConditionShownInView', () => {
  it('制限なしならどの一覧でも表示', () => {
    expect(isConditionShownInView({ targetViewsEnabled: false, targetViews: [] }, 123)).toBe(true);
  });

  it('制限ありなら指定した一覧だけ', () => {
    const condition = { targetViewsEnabled: true, targetViews: ['10', '20'] };
    expect(isConditionShownInView(condition, 20)).toBe(true);
    expect(isConditionShownInView(condition, '10')).toBe(true);
    expect(isConditionShownInView(condition, 30)).toBe(false);
    expect(isConditionShownInView(condition, null)).toBe(false);
  });
});
