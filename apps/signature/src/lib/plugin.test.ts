import { describe, expect, it } from 'vitest';
import { getNewCondition, isPluginConditionMet } from './plugin';

describe('isPluginConditionMet', () => {
  it('スペースID・添付ファイルフィールド・対象画面が揃っていれば true を返す', () => {
    const condition = {
      ...getNewCondition(),
      targetSpaceId: 'sign_space',
      targetFileFieldCode: 'sign_file',
      targetEvents: ['detail' as const],
    };
    expect(isPluginConditionMet(condition)).toBe(true);
  });

  it('スペースIDが未設定なら false を返す', () => {
    const condition = {
      ...getNewCondition(),
      targetSpaceId: '',
      targetFileFieldCode: 'sign_file',
    };
    expect(isPluginConditionMet(condition)).toBe(false);
  });

  it('添付ファイルフィールドが未設定なら false を返す', () => {
    const condition = {
      ...getNewCondition(),
      targetSpaceId: 'sign_space',
      targetFileFieldCode: '',
    };
    expect(isPluginConditionMet(condition)).toBe(false);
  });

  it('対象画面が空なら false を返す', () => {
    const condition = {
      ...getNewCondition(),
      targetSpaceId: 'sign_space',
      targetFileFieldCode: 'sign_file',
      targetEvents: [],
    };
    expect(isPluginConditionMet(condition)).toBe(false);
  });
});
