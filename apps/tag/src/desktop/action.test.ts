import { describe, expect, it } from 'vitest';
import { decodeTagData, getInitialTagData } from './action';

describe('tag desktop/action', () => {
  it('getInitialTagData が version: 1 の空タグ配列を返す', () => {
    expect(getInitialTagData()).toEqual({ version: 1, tags: [] });
  });

  it('decodeTagData が version 未指定を V1 へ移行しつつ URL デコードする', () => {
    const encoded = JSON.stringify({
      tags: [{ id: '1', value: encodeURIComponent('重要/確認') }],
    });
    expect(decodeTagData(encoded)).toEqual({
      version: 1,
      tags: [{ id: '1', value: '重要/確認' }],
    });
  });
});
