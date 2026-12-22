import { describe, expect, it } from 'vitest';
import {
  buildRecordUrl,
  evaluateCondition,
  evaluateConditions,
  fieldValueToList,
  fieldValueToText,
  getNewNotifyRuleBase,
  isTriggerEnabled,
  listTemplateFieldCodes,
  NotifyRuleBaseSchema,
  renderTemplate,
  resolveTrigger,
} from './index';

const record = {
  件名: { type: 'SINGLE_LINE_TEXT', value: '見積依頼' },
  金額: { type: 'NUMBER', value: '120000' },
  区分: { type: 'CHECK_BOX', value: ['至急', '新規'] },
  担当: { type: 'USER_SELECT', value: [{ code: 'sato', name: '佐藤' }] },
  作成者: { type: 'CREATOR', value: { code: 'suzuki', name: '鈴木' } },
  備考: { type: 'MULTI_LINE_TEXT', value: '' },
  明細: {
    type: 'SUBTABLE',
    value: [
      { id: '1', value: {} },
      { id: '2', value: {} },
    ],
  },
};

describe('schema', () => {
  it('新しいルールはスキーマを満たし、追加時の通知だけが有効', () => {
    const rule = getNewNotifyRuleBase('r1');
    expect(NotifyRuleBaseSchema.safeParse(rule).success).toBe(true);
    expect(rule.triggers).toEqual({ create: true, edit: false, status: false });
  });
});

describe('resolveTrigger / isTriggerEnabled', () => {
  it('イベントをトリガーに対応づける', () => {
    expect(resolveTrigger('app.record.create.submit.success')).toBe('create');
    expect(resolveTrigger('app.record.edit.submit.success')).toBe('edit');
    expect(resolveTrigger('app.record.detail.process.proceed')).toBe('status');
    expect(resolveTrigger('app.record.index.show')).toBeNull();
  });

  it('ステータス変更は移行先で絞り込める', () => {
    const rule = {
      ...getNewNotifyRuleBase('r'),
      triggers: { create: false, edit: false, status: true },
    };
    expect(isTriggerEnabled(rule, 'status', '完了')).toBe(true);
    expect(isTriggerEnabled({ ...rule, statusTo: ['承認待ち'] }, 'status', '完了')).toBe(false);
    expect(isTriggerEnabled({ ...rule, statusTo: ['完了'] }, 'status', '完了')).toBe(true);
    expect(isTriggerEnabled(rule, 'create')).toBe(false);
  });
});

describe('fieldValueToText / fieldValueToList', () => {
  it('種類ごとに文字列にする', () => {
    expect(fieldValueToText(record.区分)).toBe('至急, 新規');
    expect(fieldValueToText(record.担当)).toBe('佐藤');
    expect(fieldValueToText(record.作成者)).toBe('鈴木');
    expect(fieldValueToText(record.明細)).toBe('2');
    expect(fieldValueToText(undefined)).toBe('');
  });

  it('条件判定用はユーザーをコードで、空は空配列', () => {
    expect(fieldValueToList(record.担当)).toEqual(['sato']);
    expect(fieldValueToList(record.備考)).toEqual([]);
    expect(fieldValueToList(record.区分)).toEqual(['至急', '新規']);
  });
});

describe('evaluateCondition(s)', () => {
  const c = (fieldCode: string, operator: never | string, value = '') =>
    ({ id: 'x', fieldCode, operator, value }) as Parameters<typeof evaluateCondition>[1];

  it('演算子ごとに判定する', () => {
    expect(evaluateCondition(record, c('区分', 'equals', '至急'))).toBe(true);
    expect(evaluateCondition(record, c('区分', 'notEquals', '至急'))).toBe(false);
    expect(evaluateCondition(record, c('件名', 'contains', '見積'))).toBe(true);
    expect(evaluateCondition(record, c('件名', 'notContains', '見積'))).toBe(false);
    expect(evaluateCondition(record, c('備考', 'empty'))).toBe(true);
    expect(evaluateCondition(record, c('担当', 'notEmpty'))).toBe(true);
  });

  it('and / or と、未設定の行を無視する', () => {
    const conditions = [c('区分', 'equals', '至急'), c('件名', 'equals', '別件'), c('', 'equals')];
    expect(evaluateConditions(record, { conditions, conditionJoin: 'and' })).toBe(false);
    expect(evaluateConditions(record, { conditions, conditionJoin: 'or' })).toBe(true);
    expect(evaluateConditions(record, { conditions: [], conditionJoin: 'and' })).toBe(true);
  });
});

describe('renderTemplate', () => {
  it('フィールドと変数を差し込み、無いものは空にする', () => {
    expect(
      renderTemplate('{{件名}}（{{ 金額 }}円）担当: {{担当}} {{$user}} {{不明}}{{$none}}', {
        record,
        variables: { user: '足立' },
      })
    ).toBe('見積依頼（120000円）担当: 佐藤 足立 ');
  });

  it('参照しているフィールドコードを列挙する', () => {
    expect(listTemplateFieldCodes('{{件名}} {{$user}} {{件名}} {{金額}}')).toEqual([
      '件名',
      '金額',
    ]);
  });
});

describe('buildRecordUrl', () => {
  it('通常とゲストスペース', () => {
    expect(buildRecordUrl({ origin: 'https://x.cybozu.com/', appId: 3, recordId: 10 })).toBe(
      'https://x.cybozu.com/k/3/show#record=10'
    );
    expect(
      buildRecordUrl({ origin: 'https://x.cybozu.com', appId: 3, recordId: 10, guestSpaceId: 5 })
    ).toBe('https://x.cybozu.com/k/guest/5/3/show#record=10');
  });
});
