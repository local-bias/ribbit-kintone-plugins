import { describe, expect, it } from 'vitest';
import {
  buildTargetQuery,
  type ExecuteGuardState,
  escapeQueryString,
  extractRecordIds,
  filterAllowedActions,
  getActionKey,
  getExecuteBlockReason,
  needsAssigneeSelection,
  parseCountInput,
  stateHasAssignee,
} from './status-action';

const action = { name: '承認する', from: '承認待ち', to: '完了', filterCond: '' };

describe('escapeQueryString', () => {
  it('ダブルクォートとバックスラッシュをエスケープする', () => {
    expect(escapeQueryString('a"b\\c')).toBe('"a\\"b\\\\c"');
  });
});

describe('getActionKey', () => {
  it('同名でも実行元が違えば別のキー', () => {
    expect(getActionKey({ name: '差し戻す', from: 'A' })).not.toBe(
      getActionKey({ name: '差し戻す', from: 'B' })
    );
  });
});

describe('filterAllowedActions', () => {
  const actions = [action, { name: '差し戻す', from: '承認待ち', to: '未処理', filterCond: '' }];

  it('制限なしならすべて', () => {
    expect(
      filterAllowedActions(actions, { allowedActionsEnabled: false, allowedActions: [] })
    ).toHaveLength(2);
  });

  it('制限ありなら許可した名前だけ', () => {
    expect(
      filterAllowedActions(actions, {
        allowedActionsEnabled: true,
        allowedActions: ['承認する'],
      }).map((a) => a.name)
    ).toEqual(['承認する']);
  });
});

describe('buildTargetQuery', () => {
  it('一覧の条件・実行元ステータス・実行条件・作業者をすべて組み合わせる', () => {
    expect(
      buildTargetQuery({
        viewCondition: '金額 > 1000 or 区分 in ("A")',
        statusFieldCode: 'ステータス',
        assigneeFieldCode: '作業者',
        action: { ...action, filterCond: '部署 in ("営業")' },
        fromStateHasAssignee: true,
      })
    ).toBe(
      '(金額 > 1000 or 区分 in ("A")) and ステータス in ("承認待ち") and (部署 in ("営業")) and 作業者 in (LOGINUSER())'
    );
  });

  it('一覧の条件がなく作業者もいなければステータスだけ', () => {
    expect(
      buildTargetQuery({
        viewCondition: '  ',
        statusFieldCode: 'ステータス',
        assigneeFieldCode: '作業者',
        action,
        fromStateHasAssignee: false,
      })
    ).toBe('ステータス in ("承認待ち")');
  });
});

describe('作業者の判定', () => {
  it('作業者の設定があるか', () => {
    expect(stateHasAssignee({ name: 'x', assignee: { type: 'ONE', entities: [] } })).toBe(false);
    expect(stateHasAssignee({ name: 'x', assignee: { type: 'ANY', entities: [{}] } })).toBe(true);
    expect(stateHasAssignee(undefined)).toBe(false);
  });

  it('作業者を 1 人選ぶ必要があるのは ONE で候補があるときだけ', () => {
    expect(needsAssigneeSelection({ name: 'x', assignee: { type: 'ONE', entities: [{}] } })).toBe(
      true
    );
    expect(needsAssigneeSelection({ name: 'x', assignee: { type: 'ALL', entities: [{}] } })).toBe(
      false
    );
    expect(needsAssigneeSelection({ name: 'x', assignee: { type: 'ONE', entities: [] } })).toBe(
      false
    );
  });
});

describe('parseCountInput', () => {
  it('半角・全角・カンマ・「件」を読める', () => {
    expect(parseCountInput('１,２００件')).toBe(1200);
    expect(parseCountInput('abc')).toBeNull();
  });
});

describe('getExecuteBlockReason', () => {
  const base: ExecuteGuardState = {
    targetCount: 5,
    maxRecords: 0,
    countConfirmationRequired: true,
    countInput: '5',
    assigneeRequired: false,
    assigneeInput: '',
  };

  it('すべて満たせば null', () => {
    expect(getExecuteBlockReason(base)).toBeNull();
  });

  it('対象 0 件', () => {
    expect(getExecuteBlockReason({ ...base, targetCount: 0 })).toBe('empty');
  });

  it('上限超過', () => {
    expect(getExecuteBlockReason({ ...base, maxRecords: 3 })).toBe('overLimit');
  });

  it('作業者の指定が必要なのに空', () => {
    expect(getExecuteBlockReason({ ...base, assigneeRequired: true })).toBe('assigneeMissing');
    expect(
      getExecuteBlockReason({ ...base, assigneeRequired: true, assigneeInput: 'sato' })
    ).toBeNull();
  });

  it('件数の入力違い、件数入力が不要なら空欄でも可', () => {
    expect(getExecuteBlockReason({ ...base, countInput: '4' })).toBe('countMismatch');
    expect(
      getExecuteBlockReason({ ...base, countConfirmationRequired: false, countInput: '' })
    ).toBeNull();
  });
});

describe('extractRecordIds', () => {
  it('$id の数値だけを取り出す', () => {
    expect(extractRecordIds([{ $id: { value: '2' } }, { $id: { value: '' } }, {}])).toEqual([2]);
  });
});
