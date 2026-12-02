import { describe, expect, it } from 'vitest';
import { buildDraftTargetUrl, formatMessage, resolveCreateTargetKey } from './url-builder';

describe('url-builder', () => {
  it('formatMessage がプレースホルダを正しく置換する', () => {
    expect(formatMessage('リビジョン {0} → {1}', '3', '5')).toBe('リビジョン 3 → 5');
    expect(formatMessage('{0}件', 12)).toBe('12件');
  });

  it('resolveCreateTargetKey が通常新規と再利用を判別する', () => {
    expect(resolveCreateTargetKey({ reuse: false, search: '' })).toEqual({
      targetKey: 'new',
      isReuse: false,
    });
    expect(resolveCreateTargetKey({ reuse: true, search: '?record=42' })).toEqual({
      targetKey: 'reuse-42',
      isReuse: true,
    });
    expect(resolveCreateTargetKey({ reuse: true, search: '?record=invalid' })).toEqual({
      targetKey: 'reuse',
      isReuse: true,
    });
  });

  it('buildDraftTargetUrl が PC / モバイル / ゲストスペース別の URL を正しく組み立てる', () => {
    // 通常 PC 編集
    expect(
      buildDraftTargetUrl({
        draft: {
          appId: '10',
          guestSpaceId: '',
          mode: 'edit',
          recordId: '55',
          targetKey: '55',
        },
        isMobile: false,
      })
    ).toBe('/k/10/show#record=55&mode=edit');

    // ゲストスペース PC 新規
    expect(
      buildDraftTargetUrl({
        draft: {
          appId: '10',
          guestSpaceId: '7',
          mode: 'create',
          recordId: null,
          targetKey: 'new',
        },
        isMobile: false,
      })
    ).toBe('/k/guest/7/10/edit');

    // ゲストスペース モバイル 編集（モバイルは ?record= クエリ形式）
    expect(
      buildDraftTargetUrl({
        draft: {
          appId: '10',
          guestSpaceId: '7',
          mode: 'edit',
          recordId: '55',
          targetKey: '55',
        },
        isMobile: true,
      })
    ).toBe('/k/guest/7/m/10/show?record=55#mode=edit');

    // 再利用 URL
    expect(
      buildDraftTargetUrl({
        draft: {
          appId: '10',
          guestSpaceId: '',
          mode: 'create',
          recordId: null,
          targetKey: 'reuse-99',
        },
        isMobile: false,
      })
    ).toBe('/k/10/edit?record=99');
  });
});
