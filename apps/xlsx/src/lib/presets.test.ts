import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getNewCondition } from './plugin-config';
import { getMatchingConditions, resolvePresetLabel, resolveSingleButtonLabel } from './presets';

describe('presets', () => {
  it('returns all matching conditions in configured sidebar order', () => {
    const c1 = { ...getNewCondition(), id: 'c1', label: '全一覧共通', targetViewsEnabled: false };
    const c2 = {
      ...getNewCondition(),
      id: 'c2',
      label: '一覧20専用',
      targetViewsEnabled: true,
      targetViews: ['20'],
    };
    const c3 = {
      ...getNewCondition(),
      id: 'c3',
      label: '一覧30専用',
      targetViewsEnabled: true,
      targetViews: ['30'],
    };
    const c4 = {
      ...getNewCondition(),
      id: 'c4',
      label: '一覧20・30向け',
      targetViewsEnabled: true,
      targetViews: ['20', '30'],
    };

    const matched20 = getMatchingConditions([c1, c2, c3, c4], '20');
    assert.deepEqual(
      matched20.map((c) => c.id),
      ['c1', 'c2', 'c4']
    );

    const matched99 = getMatchingConditions([c2, c3], '99');
    assert.deepEqual(matched99, []);
  });

  it('resolves preset label with priority: label > fileNameTemplate > sheetName > fallback', () => {
    const base = getNewCondition();

    assert.equal(resolvePresetLabel({ ...base, label: '  経理提出用  ' }, 0), '経理提出用');
    assert.equal(
      resolvePresetLabel({ ...base, label: '   ', fileNameTemplate: '営業_{date}' }, 0),
      '営業_{date}'
    );
    assert.equal(
      resolvePresetLabel({ ...base, label: '', fileNameTemplate: '   ', sheetName: '  明細  ' }, 0),
      '明細'
    );
    assert.equal(
      resolvePresetLabel({ ...base, label: '', fileNameTemplate: '', sheetName: '' }, 2),
      '設定3'
    );
    assert.equal(
      resolvePresetLabel({ ...base, label: '', fileNameTemplate: '', sheetName: '' }, 2, '未設定'),
      '未設定'
    );
  });

  it('returns null for single button label when preset label is empty', () => {
    const base = getNewCondition();
    assert.equal(resolveSingleButtonLabel({ ...base, label: '' }), null);
    assert.equal(resolveSingleButtonLabel({ ...base, label: '   ' }), null);
    assert.equal(resolveSingleButtonLabel({ ...base, label: '顧客共有用' }), '顧客共有用');
  });
});
