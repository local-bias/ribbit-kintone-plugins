import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { evaluateCondition } from '@repo/utils/kintone-condition';
import { createStore } from 'jotai';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { getNewCondition } from '@/lib/plugin';
import type { PluginCondition, PluginFormatRule } from '@/schema/plugin-config';
import type { TableRow } from '../static';
import { formatAttrAtom, formatMatchMapAtom } from './format-styles';
import { pluginConditionAtom } from './plugin';
import { allTableRowsAtom } from './records';

// 書式ルールの評価回数を確かめるため、元の実装を呼ぶスパイに差し替える
vi.mock('@repo/utils/kintone-condition', async (importOriginal) => {
  const original = await importOriginal<typeof import('@repo/utils/kintone-condition')>();
  return { ...original, evaluateCondition: vi.fn(original.evaluateCondition) };
});

const dateField = (value: string): kintoneAPI.Field => ({ type: 'DATE', value });
const dateTimeField = (value: string): kintoneAPI.Field => ({ type: 'DATETIME', value });

const buildRow = (id: string, fields: Record<string, kintoneAPI.Field>): TableRow => ({
  record: { $id: { type: '__ID__', value: id }, ...fields },
  __quickSearch: '',
  joined: {},
});

/** 背景色を持つ（= buildCssProps が props を返す）最小構成の書式ルールを生成する */
const buildFormatRule = (
  condition: PluginFormatRule['condition'],
  fieldCode = 'targetDate'
): PluginFormatRule => ({
  id: 'rule-1',
  fieldCode,
  condition,
  targetType: 'row',
  targetFieldCode: '',
  backgroundColor: '#ff0000',
  fontColor: '#000000',
});

const dateCondition = (
  conditionType: 'dateBefore' | 'dateAfter' | 'dateEqual',
  dateValue: string
): PluginFormatRule['condition'] => ({
  conditionType,
  dateValueType: 'fixed',
  dateValue,
  dateRelativeValue: '0',
  dateRelativeUnit: 'day',
  datePreset: 'today',
});

const setup = (rule: PluginFormatRule, rows: TableRow[]) => {
  const store = createStore();
  const condition: PluginCondition = {
    ...getNewCondition(),
    formatRules: [rule],
  };
  store.set(pluginConditionAtom, condition);
  store.set(allTableRowsAtom, rows);
  return store;
};

/** 指定したルールIDがマッチしたレコードIDの一覧 */
const matchedRecordIds = (store: ReturnType<typeof createStore>, ruleId: string): string[] => {
  const map = store.get(formatMatchMapAtom);
  return [...map.entries()]
    .filter(([, ids]) => ids.split(' ').includes(ruleId))
    .map(([recordId]) => recordId);
};

describe('formatMatchMapAtom: 空白の日付フィールドの判定', () => {
  test('「より前」は空白(空文字)の日付レコードには適用されない', () => {
    const rule = buildFormatRule(dateCondition('dateBefore', '2026-06-30'));
    const rows = [
      buildRow('1', { targetDate: dateField('2020-01-01') }), // より前 → 一致
      buildRow('2', { targetDate: dateField('') }), // 空白 → 不一致
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1']);
  });

  test('「より前」は空白文字(半角スペース)の日付レコードには適用されない', () => {
    const rule = buildFormatRule(dateCondition('dateBefore', '2026-06-30'));
    const rows = [
      buildRow('1', { targetDate: dateField('2020-01-01') }),
      buildRow('2', { targetDate: dateField(' ') }), // 空白文字 → 不一致であるべき
      buildRow('3', { targetDate: dateField('\n') }), // 改行のみ → 不一致であるべき
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1']);
  });

  test('「空白のとき」は空白文字(半角スペース)の日付レコードにも適用される', () => {
    const rule = buildFormatRule({ conditionType: 'empty' });
    const rows = [
      buildRow('1', { targetDate: dateField('2020-01-01') }), // 値あり → 不一致
      buildRow('2', { targetDate: dateField('') }), // 空文字 → 一致
      buildRow('3', { targetDate: dateField('  ') }), // 空白文字 → 一致であるべき
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['2', '3']);
  });

  test('「空でないとき」は空白文字(半角スペース)の日付レコードには適用されない', () => {
    const rule = buildFormatRule({ conditionType: 'full' });
    const rows = [
      buildRow('1', { targetDate: dateField('2020-01-01') }), // 値あり → 一致
      buildRow('2', { targetDate: dateField(' ') }), // 空白文字 → 不一致であるべき
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1']);
  });

  test('DATETIME フィールドの空白文字も空白として扱う', () => {
    const rule = buildFormatRule({ conditionType: 'empty' });
    const rows = [
      buildRow('1', { targetDate: dateTimeField('2020-01-01T00:00:00Z') }), // 値あり → 不一致
      buildRow('2', { targetDate: dateTimeField(' ') }), // 空白文字 → 一致であるべき
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['2']);
  });

  test('値のある日付フィールドは従来どおり正しく判定される (回帰防止)', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const rows = [
      buildRow('1', { targetDate: dateField('2030-01-01') }), // より後 → 一致
      buildRow('2', { targetDate: dateField('2020-01-01') }), // より前 → 不一致
    ];
    const store = setup(rule, rows);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1']);
  });
});

describe('formatAttrAtom: 行単位に絞り込んだ再レンダリング抑制', () => {
  test('自身のレコードの書式属性が変わらない限り、別レコードの変更では通知されない', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const row1 = buildRow('1', { targetDate: dateField('2030-01-01') }); // 一致
    const rows = [row1, buildRow('2', { targetDate: dateField('2020-01-01') })]; // 不一致
    const store = setup(rule, rows);

    const listener1 = vi.fn();
    const unsub1 = store.sub(formatAttrAtom('1'), listener1);
    expect(store.get(formatAttrAtom('1'))).toBe('rule-1');

    // レコード'2'のみを変更(レコード'1'の書式属性は変化しない)
    store.set(allTableRowsAtom, [row1, buildRow('2', { targetDate: dateField('2020-06-01') })]);

    expect(listener1).not.toHaveBeenCalled();
    unsub1();
  });

  test('自身のレコードの書式属性が変わった場合は通知される', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const rows = [buildRow('1', { targetDate: dateField('2020-01-01') })]; // 不一致
    const store = setup(rule, rows);

    const listener = vi.fn();
    const unsub = store.sub(formatAttrAtom('1'), listener);
    expect(store.get(formatAttrAtom('1'))).toBeUndefined();

    // レコード'1'を一致するよう変更
    store.set(allTableRowsAtom, [buildRow('1', { targetDate: dateField('2030-01-01') })]);

    expect(listener).toHaveBeenCalled();
    expect(store.get(formatAttrAtom('1'))).toBe('rule-1');
    unsub();
  });
});

describe('formatMatchMapAtom: 評価結果のキャッシュ', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.mocked(evaluateCondition).mockClear();
  });

  /** 評価したレコードのID(評価した順) */
  const evaluatedRecordIds = () =>
    vi.mocked(evaluateCondition).mock.calls.map(([, record]) => record.$id?.value);

  const buildRows = () => [
    buildRow('1', { targetDate: dateField('2030-01-01') }),
    buildRow('2', { targetDate: dateField('2020-01-01') }),
    buildRow('3', { targetDate: dateField('2030-06-01') }),
  ];

  test('1行を編集すると、その行だけを評価し直す', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const rows = buildRows();
    const store = setup(rule, rows);
    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1', '3']);
    vi.mocked(evaluateCondition).mockClear();

    store.set(allTableRowsAtom, [
      rows[0] as TableRow,
      buildRow('2', { targetDate: dateField('2031-01-01') }),
      rows[2] as TableRow,
    ]);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1', '2', '3']);
    expect(evaluatedRecordIds()).toEqual(['2']);
  });

  test('ルールを変えると、全件を評価し直す', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const rows = buildRows();
    const store = setup(rule, rows);
    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1', '3']);
    vi.mocked(evaluateCondition).mockClear();

    store.set(pluginConditionAtom, {
      ...getNewCondition(),
      formatRules: [buildFormatRule(dateCondition('dateBefore', '2026-06-30'))],
    });

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['2']);
    expect(evaluatedRecordIds()).toEqual(['1', '2', '3']);
  });

  test('ルール以外の設定を変えても、評価し直さない', () => {
    const rule = buildFormatRule(dateCondition('dateAfter', '2026-06-30'));
    const rows = buildRows();
    const store = setup(rule, rows);
    const condition = store.get(pluginConditionAtom) as PluginCondition;
    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1', '3']);
    vi.mocked(evaluateCondition).mockClear();

    store.set(pluginConditionAtom, { ...condition, isCaseSensitive: !condition.isCaseSensitive });

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1', '3']);
    expect(evaluatedRecordIds()).toEqual([]);
  });

  test('日付が変わった後に再計算するときは、全件を評価し直す(今日などの相対日付のため)', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 5, 30, 23, 59));
    const rule = buildFormatRule({
      conditionType: 'dateEqual',
      dateValueType: 'preset',
      dateValue: '',
      dateRelativeValue: '0',
      dateRelativeUnit: 'day',
      datePreset: 'today',
    });
    const rows = [
      buildRow('1', { targetDate: dateField('2026-06-30') }),
      buildRow('2', { targetDate: dateField('2026-07-01') }),
    ];
    const store = setup(rule, rows);
    expect(matchedRecordIds(store, 'rule-1')).toEqual(['1']);

    vi.setSystemTime(new Date(2026, 6, 1, 0, 1));
    store.set(allTableRowsAtom, [...rows, buildRow('3', { targetDate: dateField('2020-01-01') })]);

    expect(matchedRecordIds(store, 'rule-1')).toEqual(['2']);
  });
});
