import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { FieldConditionValue } from '@repo/kintone-react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Binding, PluginCondition } from '@/schema/plugin-config';

const { getRecordsMock } = vi.hoisted(() => ({ getRecordsMock: vi.fn() }));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getRecords: getRecordsMock,
  getAppId: () => 1,
}));

const {
  applyDateOffset,
  canExecuteAction,
  convertFieldValue,
  evaluateCalcExpression,
  generateErrorLog,
  getAbstractEventType,
  getDynamicDstQuery,
  resolveBindingValue,
  shouldExecuteForProcess,
} = await import('./actions');

const field = (value: unknown, type: string): kintoneAPI.Field =>
  ({ type, value }) as unknown as kintoneAPI.Field;

const property = (code: string, type: string): kintoneAPI.FieldProperty =>
  ({ code, type, label: code }) as unknown as kintoneAPI.FieldProperty;

beforeEach(() => {
  getRecordsMock.mockReset();
});

describe('getAbstractEventType', () => {
  test.each([
    ['app.record.create.submit.success', 'create'],
    ['app.record.edit.submit.success', 'update'],
    ['app.record.index.edit.submit.success', 'update'],
    ['app.record.detail.delete.submit', 'delete'],
    ['app.record.index.delete.submit', 'delete'],
    ['app.record.detail.process.proceed', 'process'],
    ['mobile.app.record.create.submit.success', 'create'],
  ])('%s を %s として扱う', (eventType, expected) => {
    expect(getAbstractEventType(eventType)).toBe(expected);
  });

  test('対応していないイベントはnullを返す', () => {
    expect(getAbstractEventType('app.record.index.show')).toBeNull();
  });
});

describe('shouldExecuteForProcess', () => {
  const condition = (processActions: string[], processStatuses: string[]): PluginCondition =>
    ({ processActions, processStatuses }) as PluginCondition;

  test('アクション・ステータスがどちらも未設定なら常に実行する', () => {
    expect(
      shouldExecuteForProcess({ condition: condition([], []), action: '承認', nextStatus: '完了' })
    ).toBe(true);
  });

  test('対象アクションに含まれる場合のみ実行する', () => {
    const target = condition(['承認'], []);
    expect(shouldExecuteForProcess({ condition: target, action: '承認', nextStatus: '完了' })).toBe(
      true
    );
    expect(shouldExecuteForProcess({ condition: target, action: '差戻', nextStatus: '完了' })).toBe(
      false
    );
  });

  test('対象ステータスに含まれる場合のみ実行する', () => {
    const target = condition([], ['完了']);
    expect(shouldExecuteForProcess({ condition: target, action: '承認', nextStatus: '完了' })).toBe(
      true
    );
    expect(
      shouldExecuteForProcess({ condition: target, action: '承認', nextStatus: '作業中' })
    ).toBe(false);
  });

  test('アクションとステータスの両方を満たす必要がある', () => {
    const target = condition(['承認'], ['完了']);
    expect(shouldExecuteForProcess({ condition: target, action: '承認', nextStatus: '完了' })).toBe(
      true
    );
    expect(
      shouldExecuteForProcess({ condition: target, action: '承認', nextStatus: '作業中' })
    ).toBe(false);
  });
});

describe('canExecuteAction', () => {
  const record = { $id: field('1', '__ID__') } as unknown as kintoneAPI.RecordData;

  test('実行条件が未設定の場合は常に実行できる', async () => {
    await expect(canExecuteAction({ record, query: '', srcConditions: [] })).resolves.toBe(true);
    await expect(canExecuteAction({ record, query: '   ', srcConditions: [] })).resolves.toBe(true);
    expect(getRecordsMock).not.toHaveBeenCalled();
  });

  test('モダン形式の条件はレコードを直接評価しAPIを呼ばない', async () => {
    const srcConditions = [
      { fieldCode: 'status', conditionType: 'equal', conditionValue: '完了' },
    ] as FieldConditionValue[];
    const target = {
      $id: field('1', '__ID__'),
      status: field('完了', 'SINGLE_LINE_TEXT'),
    } as unknown as kintoneAPI.RecordData;

    await expect(canExecuteAction({ record: target, query: '', srcConditions })).resolves.toBe(
      true
    );
    expect(getRecordsMock).not.toHaveBeenCalled();
  });

  test('モダン形式の条件をすべて満たさない場合は実行できない', async () => {
    const srcConditions = [
      { fieldCode: 'status', conditionType: 'equal', conditionValue: '完了' },
      { fieldCode: 'kind', conditionType: 'equal', conditionValue: 'A' },
    ] as FieldConditionValue[];
    const target = {
      status: field('完了', 'SINGLE_LINE_TEXT'),
      kind: field('B', 'SINGLE_LINE_TEXT'),
    } as unknown as kintoneAPI.RecordData;

    await expect(canExecuteAction({ record: target, query: '', srcConditions })).resolves.toBe(
      false
    );
  });

  test('モダン形式が設定されている場合はレガシークエリを使用しない', async () => {
    const srcConditions = [
      { fieldCode: 'status', conditionType: 'always' },
    ] as FieldConditionValue[];

    await expect(
      canExecuteAction({ record, query: 'status = "完了"', srcConditions })
    ).resolves.toBe(true);
    expect(getRecordsMock).not.toHaveBeenCalled();
  });

  test('レガシークエリはレコードIDを付与して判定する', async () => {
    getRecordsMock.mockResolvedValue({ records: [{}] });

    await expect(
      canExecuteAction({ record, query: 'status = "完了"', srcConditions: [] })
    ).resolves.toBe(true);
    expect(getRecordsMock.mock.calls[0]?.[0].query).toBe('$id = "1" and (status = "完了")');
  });

  test('レガシークエリに一致しない場合は実行できない', async () => {
    getRecordsMock.mockResolvedValue({ records: [] });

    await expect(
      canExecuteAction({ record, query: 'status = "完了"', srcConditions: [] })
    ).resolves.toBe(false);
  });
});

describe('getDynamicDstQuery', () => {
  test('`in` が使えるフィールドタイプはinで絞り込む', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field('A001', 'SINGLE_LINE_TEXT'),
        dstKeyFieldProperty: property('dstKey', 'SINGLE_LINE_TEXT'),
      })
    ).toBe('dstKey in ("A001")');
  });

  test('日付系フィールドは等号で絞り込む', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field('2026-08-07', 'DATE'),
        dstKeyFieldProperty: property('dstDate', 'DATE'),
      })
    ).toBe('dstDate = "2026-08-07"');
  });

  test('ラジオボタンは等号で絞り込む', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field('選択肢1', 'RADIO_BUTTON'),
        dstKeyFieldProperty: property('dstKey', 'DROP_DOWN'),
      })
    ).toBe('dstKey = "選択肢1"');
  });

  test('チェックボックスは選択値すべてをinで絞り込む', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field(['A', 'B'], 'CHECK_BOX'),
        dstKeyFieldProperty: property('dstKey', 'CHECK_BOX'),
      })
    ).toBe('dstKey in ("A","B")');
  });

  test('複数行文字列などはlikeで絞り込む', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field('メモ', 'MULTI_LINE_TEXT'),
        dstKeyFieldProperty: property('dstNote', 'MULTI_LINE_TEXT'),
      })
    ).toBe('dstNote like "メモ"');
  });

  test.each([
    [
      'in',
      field('12" パイプ', 'SINGLE_LINE_TEXT'),
      'SINGLE_LINE_TEXT',
      'dstKey in ("12\\" パイプ")',
    ],
    ['=(日付系)', field('a"b', 'SINGLE_LINE_TEXT'), 'DATE', 'dstKey = "a\\"b"'],
    ['=(ラジオボタン)', field('a"b', 'RADIO_BUTTON'), 'DROP_DOWN', 'dstKey = "a\\"b"'],
    [
      'in(チェックボックス)',
      field(['a"b', 'c\\d'], 'CHECK_BOX'),
      'CHECK_BOX',
      'dstKey in ("a\\"b","c\\\\d")',
    ],
    ['like', field('a"b', 'MULTI_LINE_TEXT'), 'MULTI_LINE_TEXT', 'dstKey like "a\\"b"'],
  ])('%s の条件ではキー値をエスケープする', (_label, srcKeyField, dstType, expected) => {
    expect(
      getDynamicDstQuery({ srcKeyField, dstKeyFieldProperty: property('dstKey', dstType) })
    ).toBe(expected);
  });

  test('クエリの構造を変えようとするキー値でも、条件が広がらない', () => {
    expect(
      getDynamicDstQuery({
        srcKeyField: field('x") or $id > ("0', 'SINGLE_LINE_TEXT'),
        dstKeyFieldProperty: property('dstKey', 'SINGLE_LINE_TEXT'),
      })
    ).toBe('dstKey in ("x\\") or $id > (\\"0")');
  });

  test.each([
    ['空文字', field('', 'SINGLE_LINE_TEXT'), 'SINGLE_LINE_TEXT'],
    ['未選択のラジオボタン', field(null, 'RADIO_BUTTON'), 'DROP_DOWN'],
    ['未選択のチェックボックス', field([], 'CHECK_BOX'), 'CHECK_BOX'],
  ])(
    '%s のキーでは、全件に一致しうるクエリを作らず例外を投げる',
    (_label, srcKeyField, dstType) => {
      expect(() =>
        getDynamicDstQuery({ srcKeyField, dstKeyFieldProperty: property('dstKey', dstType) })
      ).toThrow(/キー/);
    }
  );

  test.each(['CATEGORY', 'GROUP', 'REFERENCE_TABLE', 'SUBTABLE'])(
    'サポートされないフィールドタイプ %s では例外を投げる',
    (type) => {
      expect(() =>
        getDynamicDstQuery({
          srcKeyField: field('A', 'SINGLE_LINE_TEXT'),
          dstKeyFieldProperty: property('dstKey', type),
        })
      ).toThrow(/サポートされていないフィールドタイプ/);
    }
  );
});

describe('convertFieldValue', () => {
  test('同じフィールドタイプ同士はそのまま値を引き継ぐ', () => {
    expect(
      convertFieldValue({
        srcField: field('A', 'SINGLE_LINE_TEXT'),
        dstPropertyType: 'SINGLE_LINE_TEXT',
      })
    ).toBe('A');
  });

  test('文字列系フィールドへは文字列に変換する', () => {
    expect(
      convertFieldValue({ srcField: field(['A', 'B'], 'CHECK_BOX'), dstPropertyType: 'DROP_DOWN' })
    ).toBe('A, B');
  });

  test('複数選択フィールドへは配列に変換する', () => {
    expect(
      convertFieldValue({
        srcField: field('A', 'SINGLE_LINE_TEXT'),
        dstPropertyType: 'CHECK_BOX',
      })
    ).toEqual(['A']);
    expect(
      convertFieldValue({
        srcField: field(['A', 'B'], 'MULTI_SELECT'),
        dstPropertyType: 'CHECK_BOX',
      })
    ).toEqual(['A', 'B']);
  });

  test('ユーザー選択フィールドへはコード付きのオブジェクトに変換する', () => {
    expect(
      convertFieldValue({
        srcField: field('user1', 'SINGLE_LINE_TEXT'),
        dstPropertyType: 'USER_SELECT',
      })
    ).toEqual([{ code: 'user1', name: '' }]);
    expect(
      convertFieldValue({
        srcField: field(['a', 'b'], 'CHECK_BOX'),
        dstPropertyType: 'GROUP_SELECT',
      })
    ).toEqual([
      { code: 'a', name: '' },
      { code: 'b', name: '' },
    ]);
  });

  test.each(['FILE', 'CATEGORY', 'SUBTABLE', 'RECORD_NUMBER'])(
    '更新できないフィールドタイプ %s ではnullを返す',
    (dstPropertyType) => {
      expect(
        convertFieldValue({
          srcField: field('A', 'SINGLE_LINE_TEXT'),
          dstPropertyType: dstPropertyType as kintoneAPI.FieldPropertyType,
        })
      ).toBeNull();
    }
  );
});

describe('applyDateOffset', () => {
  test.each([
    ['2026-08-07', 3, 'day', '2026-08-10'],
    ['2026-08-07', -7, 'day', '2026-07-31'],
    ['2026-08-07', 1, 'month', '2026-09-07'],
    ['2026-08-07', -8, 'month', '2025-12-07'],
    ['2026-08-07', 1, 'year', '2027-08-07'],
  ] as const)('日付 %s に %s %s を加算する', (dateStr, value, unit, expected) => {
    expect(applyDateOffset(dateStr, value, unit)).toBe(expected);
  });

  test('月末をまたぐ加算はカレンダー上の繰り上がりに従う', () => {
    // 1月31日の1ヶ月後は3月3日(2026年は平年)
    expect(applyDateOffset('2026-01-31', 1, 'month')).toBe('2026-03-03');
  });

  test('日時形式では時刻部分を保持する', () => {
    expect(applyDateOffset('2026-08-07T10:30:00Z', 1, 'day')).toBe('2026-08-08T10:30:00Z');
  });

  test('オフセットが0の場合は同じ値を返す', () => {
    expect(applyDateOffset('2026-08-07', 0, 'day')).toBe('2026-08-07');
  });

  test.each([
    ['空文字', ''],
    ['日付として解釈できない文字列', 'not-a-date'],
  ])('%s はそのまま返す', (_label, dateStr) => {
    expect(applyDateOffset(dateStr, 1, 'day')).toBe(dateStr);
  });
});

describe('evaluateCalcExpression', () => {
  const record = {
    単価: field('100', 'NUMBER'),
    数量: field('3', 'NUMBER'),
    名前: field('一郎', 'SINGLE_LINE_TEXT'),
  } as unknown as kintoneAPI.RecordData;

  test('フィールドコードを値に置換して計算する', () => {
    expect(evaluateCalcExpression('{{fieldCode:単価}} * {{fieldCode:数量}}', record)).toBe('300');
  });

  test('リテラルとフィールドを混在できる', () => {
    expect(evaluateCalcExpression('({{fieldCode:単価}} + 50) * 2', record)).toBe('300');
  });

  test('存在しないフィールドは0として扱う', () => {
    expect(evaluateCalcExpression('{{fieldCode:存在しない}} + 5', record)).toBe('5');
  });

  test('数値に変換できないフィールドは0として扱う', () => {
    expect(evaluateCalcExpression('{{fieldCode:名前}} + 5', record)).toBe('5');
  });

  test('無効な式は0を返す', () => {
    expect(evaluateCalcExpression('{{fieldCode:単価}} * ', record)).toBe('0');
  });
});

describe('resolveBindingValue', () => {
  const srcRecord = {
    name: field('一郎', 'SINGLE_LINE_TEXT'),
    lastName: field('山田', 'SINGLE_LINE_TEXT'),
    price: field('100', 'NUMBER'),
    date: field('2026-08-07', 'DATE'),
    empty: field('', 'DATE'),
  } as unknown as kintoneAPI.RecordData;

  const resolve = (binding: Binding, dstPropertyType = 'SINGLE_LINE_TEXT') =>
    resolveBindingValue({
      binding,
      srcRecord,
      dstPropertyType: dstPropertyType as kintoneAPI.FieldPropertyType,
    });

  test('タイプが未設定の場合はフィールドコピーとして扱う', () => {
    expect(resolve({ id: '1', dstFieldCode: 'dst', srcFieldCode: 'name' })).toBe('一郎');
  });

  test('コピー元フィールドが存在しない場合はnullを返す', () => {
    expect(
      resolve({ id: '1', dstFieldCode: 'dst', type: 'field', srcFieldCode: 'missing' })
    ).toBeNull();
  });

  test('固定値をそのまま返す', () => {
    expect(resolve({ id: '1', dstFieldCode: 'dst', type: 'fixed', fixedValue: '固定' })).toBe(
      '固定'
    );
    expect(resolve({ id: '1', dstFieldCode: 'dst', type: 'fixed' })).toBe('');
  });

  test('文字列結合ではフィールドと固定テキストを組み合わせる', () => {
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'concat',
        concatExpression: '{{fieldCode:lastName}} {{fieldCode:name}} 様',
      })
    ).toBe('山田 一郎 様');
  });

  test('文字列結合で存在しないフィールドは空文字に置換する', () => {
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'concat',
        concatExpression: '[{{fieldCode:missing}}]',
      })
    ).toBe('[]');
  });

  test('計算式を評価する', () => {
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'calc',
        calcExpression: '{{fieldCode:price}} * 1.1',
      })
    ).toBe('110.00000000000001');
  });

  test('日付オフセットを適用する', () => {
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'date_offset',
        dateOffsetSrcFieldCode: 'date',
        dateOffsetValue: 10,
        dateOffsetUnit: 'day',
      })
    ).toBe('2026-08-17');
  });

  test('日付オフセットの基準フィールドが空の場合はnullを返す', () => {
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'date_offset',
        dateOffsetSrcFieldCode: 'empty',
        dateOffsetValue: 1,
        dateOffsetUnit: 'day',
      })
    ).toBeNull();
    expect(
      resolve({
        id: '1',
        dstFieldCode: 'dst',
        type: 'date_offset',
        dateOffsetSrcFieldCode: 'missing',
        dateOffsetValue: 1,
        dateOffsetUnit: 'day',
      })
    ).toBeNull();
  });
});

describe('generateErrorLog', () => {
  test('Errorのメッセージを含める', () => {
    expect(generateErrorLog(new Error('失敗しました'))).toContain('失敗しました');
  });

  test('文字列をそのまま含める', () => {
    expect(generateErrorLog('失敗しました')).toContain('失敗しました');
  });

  test.each([
    ['null', null],
    ['undefined', undefined],
  ])('%s の場合は不明なエラーとして扱う', (_label, error) => {
    expect(generateErrorLog(error)).toBeTruthy();
  });

  test('kintoneのバリデーションエラーからフィールドごとのメッセージを組み立てる', () => {
    const error = {
      results: [
        {
          code: 'CB_VA01',
          message: '入力内容が正しくありません',
          errors: { 名前: { messages: ['必須です'] } },
        },
      ],
    };

    expect(generateErrorLog(error)).toContain('必須です');
  });

  test('messageを持つオブジェクトからメッセージを取り出す', () => {
    expect(generateErrorLog({ message: 'APIエラー' })).toContain('APIエラー');
  });

  test('バルクリクエストで失敗したリクエストのメッセージを取り出す', () => {
    // 成功したリクエストの要素は `{}` になる
    const error = {
      results: [
        {},
        { message: '指定したレコード（id: 33）が見つかりません。', id: 'x', code: 'GAIA_RE01' },
        {},
      ],
    };

    expect(generateErrorLog(error)).toContain('指定したレコード（id: 33）が見つかりません。');
  });

  test('バリデーションエラーは、すべてのフィールドのメッセージを残す', () => {
    const error = {
      results: [
        {
          code: 'CB_VA01',
          message: '入力内容が正しくありません。',
          errors: {
            'records[3].金額.value': { messages: ['数字でなければなりません。'] },
            'records[7].担当者.value': { messages: ['必須です。'] },
          },
        },
      ],
    };

    const log = generateErrorLog(error);
    expect(log).toContain('入力内容が正しくありません。');
    expect(log).toContain('records[3].金額.value: 数字でなければなりません。');
    expect(log).toContain('records[7].担当者.value: 必須です。');
  });

  test('単体のAPIのバリデーションエラーからも、フィールドのメッセージを取り出す', () => {
    const error = {
      code: 'CB_VA01',
      message: '入力内容が正しくありません。',
      errors: { 'record.金額.value': { messages: ['数字でなければなりません。'] } },
    };

    expect(generateErrorLog(error)).toContain('record.金額.value: 数字でなければなりません。');
  });

  test('フィールドのメッセージが多い場合は、先頭だけを表示して残りの件数を示す', () => {
    const errors = Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [`records[${i}].金額.value`, { messages: ['不正'] }])
    );

    const log = generateErrorLog({ results: [{ code: 'CB_VA01', message: '不正です', errors }] });

    expect(log).toContain('records[0].金額.value');
    expect(log).toContain('records[9].金額.value');
    expect(log).not.toContain('records[10].金額.value');
    expect(log).toContain('ほか15件のエラーがあります');
  });

  test.each([
    ['メッセージを持たないバルクリクエストのエラー', { results: [{}, {}] }],
    ['results が配列でないエラー', { results: 'x' }],
    ['空のオブジェクト', {}],
  ])('%s でも、空文字ではなく不明なエラーとして扱う', (_label, error) => {
    expect(generateErrorLog(error)).toBe('不明なエラーが発生しました');
  });
});
