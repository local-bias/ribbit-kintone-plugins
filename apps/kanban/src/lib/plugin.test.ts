import { describe, expect, it } from 'vitest';
import { getConditionFieldCodes, getNewCondition, isPluginConditionMet } from './plugin';

describe('kanban lib/plugin helpers', () => {
  it('isPluginConditionMet は viewId・titleFieldCode・statusFieldCode が揃った場合のみ true を返す', () => {
    const base = getNewCondition();
    expect(isPluginConditionMet(base)).toBe(false);

    const valid = {
      ...base,
      viewId: '1',
      titleFieldCode: 'title',
      statusFieldCode: 'status',
    };
    expect(isPluginConditionMet(valid)).toBe(true);
    expect(isPluginConditionMet({ ...valid, statusFieldCode: '' })).toBe(false);
  });

  it('getConditionFieldCodes は未設定の空文字列を除いて対象フィールドコード一覧を返す', () => {
    const condition = {
      ...getNewCondition(),
      titleFieldCode: 'title',
      statusFieldCode: 'status',
      deadlineFieldCode: 'due',
      cardDisplayFieldCodes: ['tag', '', 'client'],
    };

    expect(getConditionFieldCodes(condition)).toEqual(['title', 'status', 'due', 'tag', 'client']);
  });
});
