import {
  type GetYuruCharaOptions,
  getYuruChara,
  type kintoneAPI,
  sortField,
} from '@konomi-app/kintone-utilities';
import { createStore } from 'jotai';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { getQuickSearchString } from '@/lib/kintone';
import { getNewCondition, getNewExtractedInput } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import type { TableRow } from '../static';
import { fieldPropertiesAtom } from './kintone';
import { paginationChunkAtom, paginationIndexAtom } from './pagination';
import {
  defaultSortConditionAtom,
  extractedSearchConditionsAtom,
  pluginConditionAtom,
} from './plugin';
import {
  allTableRowsAtom,
  areAllRecordsReadyAtom,
  autocompleteValuesAtom,
  awaitingSearchReasonAtom,
  currentPaginationIndexAtom,
  displayingTableRowsAtom,
  filteredTableRowsAtom,
  isAwaitingSearchAtom,
  tableRowLengthAtom,
  unfilteredTableRowLengthAtom,
} from './records';
import { searchTextAtom } from './search-text';
import { sortingAtom } from './sorting';

// 正規化(getYuruChara)の呼び出し回数を確かめるため、元の実装を呼ぶスパイに差し替える
vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const original = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return {
    ...original,
    getYuruChara: vi.fn(original.getYuruChara),
    sortField: vi.fn(original.sortField),
  };
});

// vitest.setup.ts のスタブにより currentAppIdAtom はこの値を返す
const CURRENT_APP_ID = '1';

const INSENSITIVE_OPTIONS: GetYuruCharaOptions = {
  isCaseSensitive: false,
  isKatakanaSensitive: false,
  isHankakuKatakanaSensitive: false,
  isZenkakuEisujiSensitive: false,
  isHebonSensitive: false,
  isHyphenSensitive: false,
};

const textField = (value: string): kintoneAPI.Field => ({ type: 'SINGLE_LINE_TEXT', value });
const numberField = (value: string): kintoneAPI.Field => ({ type: 'NUMBER', value });
const dateField = (value: string): kintoneAPI.Field => ({ type: 'DATE', value });
const dateTimeField = (value: string): kintoneAPI.Field => ({ type: 'DATETIME', value });
const checkBoxField = (value: string[]): kintoneAPI.Field => ({ type: 'CHECK_BOX', value });

/**
 * initialize-records.ts の getTableRow と同じ要領で、
 * __quickSearch を事前計算した行を生成する
 */
const buildRow = (
  id: string,
  fields: Record<string, kintoneAPI.Field>,
  options: GetYuruCharaOptions = INSENSITIVE_OPTIONS
): TableRow => {
  const record: kintoneAPI.RecordData = {
    $id: { type: '__ID__', value: id },
    ...fields,
  };
  return {
    record,
    __quickSearch: getYuruChara(getQuickSearchString(record), options),
    joined: {},
  };
};

const setup = (params: { rows?: TableRow[]; condition?: Partial<PluginCondition> } = {}) => {
  const store = createStore();
  const condition: PluginCondition = {
    ...getNewCondition(),
    viewFields: [],
    extractedInputs: [],
    joinConditions: [],
    ...params.condition,
  };
  store.set(pluginConditionAtom, condition);
  store.set(allTableRowsAtom, params.rows ?? []);
  return { store, condition };
};

const recordIds = (rows: TableRow[]): string[] =>
  rows.map(({ record }) => record.$id?.value as string);

describe('filteredTableRowsAtom: クイック検索', () => {
  test('検索条件が何もない場合は元の配列をそのまま返す (参照が同一)', () => {
    const rows = [buildRow('1', { name: textField('りんご') })];
    const { store } = setup({ rows });

    // パイプライン全体 (結合・ソート・フィルター) が素通しされ、新しい配列が生成されないこと
    expect(store.get(filteredTableRowsAtom)).toBe(rows);
  });

  test('検索語に部分一致する行のみ返す', () => {
    const rows = [
      buildRow('1', { name: textField('りんごジュース') }),
      buildRow('2', { name: textField('みかんジュース') }),
    ];
    const { store } = setup({ rows });

    store.set(searchTextAtom, 'りんご');

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('複数の検索語はAND条件として扱う (フィールド横断)', () => {
    const rows = [
      buildRow('1', { name: textField('りんご'), category: textField('果物') }),
      buildRow('2', { name: textField('りんご'), category: textField('飲料') }),
    ];
    const { store } = setup({ rows });

    store.set(searchTextAtom, 'りんご 果物');

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('大文字小文字・カタカナひらがなを区別せずに一致する (既定設定)', () => {
    const rows = [
      buildRow('1', { name: textField('Apple Juice') }),
      buildRow('2', { name: textField('カエル') }),
    ];
    const { store } = setup({ rows });

    store.set(searchTextAtom, 'apple');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    store.set(searchTextAtom, 'かえる');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2']);
  });

  test('isCaseSensitive 有効時は大文字小文字を区別する', () => {
    const sensitiveOptions: GetYuruCharaOptions = {
      ...INSENSITIVE_OPTIONS,
      isCaseSensitive: true,
    };
    const rows = [buildRow('1', { name: textField('Apple') }, sensitiveOptions)];
    const { store } = setup({ rows, condition: { isCaseSensitive: true } });

    store.set(searchTextAtom, 'apple');
    expect(store.get(filteredTableRowsAtom)).toHaveLength(0);

    store.set(searchTextAtom, 'Apple');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('一致しない場合は空配列を返す', () => {
    const rows = [buildRow('1', { name: textField('りんご') })];
    const { store } = setup({ rows });

    store.set(searchTextAtom, 'ぶどう');

    expect(store.get(filteredTableRowsAtom)).toHaveLength(0);
  });
});

describe('filteredTableRowsAtom: ソート', () => {
  test('isSortable が無効な場合はソートしない', () => {
    const rows = [
      buildRow('1', { name: textField('い') }),
      buildRow('2', { name: textField('あ') }),
    ];
    const { store } = setup({ rows, condition: { isSortable: false } });

    store.set(sortingAtom, { field: 'name', order: 'asc' });

    expect(store.get(filteredTableRowsAtom)).toBe(rows);
  });
});

describe('filteredTableRowsAtom: デフォルトソート', () => {
  test('全レコード取得が完了するまでデフォルトソートを適用しない', () => {
    const rows = [
      buildRow('1', { name: textField('い') }),
      buildRow('2', { name: textField('あ') }),
    ];
    const { store } = setup({ rows });
    store.set(defaultSortConditionAtom, [{ field: 'name', order: 'asc' }]);

    // 取得中 (未完了) は元の順序のまま
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);

    // 取得完了後にソートが適用される
    store.set(areAllRecordsReadyAtom(CURRENT_APP_ID), true);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1']);
  });

  test('降順のデフォルトソートを適用できる', () => {
    const rows = [
      buildRow('1', { name: textField('あ') }),
      buildRow('2', { name: textField('う') }),
      buildRow('3', { name: textField('い') }),
    ];
    const { store } = setup({ rows });
    store.set(defaultSortConditionAtom, [{ field: 'name', order: 'desc' }]);
    store.set(areAllRecordsReadyAtom(CURRENT_APP_ID), true);

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);
  });
});

describe('filteredTableRowsAtom: 既定ソートの結果の使い回し', () => {
  afterEach(() => {
    vi.mocked(sortField).mockClear();
  });

  const setupSorted = () => {
    const rows = [
      buildRow('1', { price: numberField('10'), name: textField('a') }),
      buildRow('2', { price: numberField('30'), name: textField('b') }),
      buildRow('3', { price: numberField('20'), name: textField('c') }),
    ];
    const { store } = setup({ rows });
    store.set(defaultSortConditionAtom, [{ field: 'price', order: 'desc' }]);
    store.set(areAllRecordsReadyAtom(CURRENT_APP_ID), true);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);
    vi.mocked(sortField).mockClear();
    return { store, rows };
  };

  const replaceRow = (rows: TableRow[], index: number, row: TableRow) =>
    rows.map((current, i) => (i === index ? row : current));

  test('並び替えのキーが変わらない行の更新では、並べ替え直さずに行を差し替える', () => {
    const { store, rows } = setupSorted();
    const updated = buildRow('3', { price: numberField('20'), name: textField('changed') });

    store.set(allTableRowsAtom, replaceRow(rows, 2, updated));

    const result = store.get(filteredTableRowsAtom);
    expect(recordIds(result)).toEqual(['2', '3', '1']);
    expect(result[1]).toBe(updated);
    expect(result[0]).toBe(rows[1]);
    expect(sortField).not.toHaveBeenCalled();
  });

  test('並び替えのキーが変わった行の更新では、並べ替え直す', () => {
    const { store, rows } = setupSorted();

    store.set(
      allTableRowsAtom,
      replaceRow(rows, 0, buildRow('1', { price: numberField('40'), name: textField('a') }))
    );

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2', '3']);
  });

  test('並び替えのキーとなるフィールドが無くなった場合は、全件を並べ替えた結果と一致する', () => {
    const { store, rows } = setupSorted();
    const nextRows = replaceRow(rows, 1, buildRow('2', { name: textField('b') }));

    store.set(allTableRowsAtom, nextRows);

    const fresh = setup({ rows: nextRows }).store;
    fresh.set(defaultSortConditionAtom, [{ field: 'price', order: 'desc' }]);
    fresh.set(areAllRecordsReadyAtom(CURRENT_APP_ID), true);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(
      recordIds(fresh.get(filteredTableRowsAtom))
    );
  });

  test('行の追加・削除では、並べ替え直す', () => {
    const { store, rows } = setupSorted();

    store.set(allTableRowsAtom, [buildRow('4', { price: numberField('25') }), ...rows]);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '4', '3', '1']);

    store.set(allTableRowsAtom, rows.slice(1));
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3']);
  });

  test('既定ソートの条件が変わると、並べ替え直す', () => {
    const { store, rows } = setupSorted();
    store.set(defaultSortConditionAtom, [{ field: 'price', order: 'asc' }]);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '3', '2']);

    // 条件を変えた後も、キーが変わらない更新では使い回す
    vi.mocked(sortField).mockClear();
    const updated = buildRow('2', { price: numberField('30'), name: textField('changed') });
    store.set(allTableRowsAtom, replaceRow(rows, 1, updated));
    expect(store.get(filteredTableRowsAtom)[2]).toBe(updated);
    expect(sortField).not.toHaveBeenCalled();
  });
});

describe('filteredTableRowsAtom: 絞り込み検索条件', () => {
  test('text型: 正規化した部分一致で絞り込み、対象フィールドがない行は素通しする', () => {
    const rows = [
      buildRow('1', { name: textField('カエル') }),
      buildRow('2', { name: textField('うさぎ') }),
      buildRow('3', { other: textField('かめ') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'text', fieldCode: 'name' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'name',
      value: 'かえる',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '3']);
  });

  test('autocomplete型: 完全一致で絞り込む', () => {
    const rows = [
      buildRow('1', { status: textField('対応中') }),
      buildRow('2', { status: textField('対応完了') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'autocomplete', fieldCode: 'status' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'autocomplete',
      fieldCode: 'status',
      value: '対応中',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('multi-select型: チェックボックスはいずれかの値を含めば一致する', () => {
    const rows = [
      buildRow('1', { tags: checkBoxField(['A', 'B']) }),
      buildRow('2', { tags: checkBoxField(['C']) }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'multi-select', fieldCode: 'tags' }],
      },
    });
    store.set(fieldPropertiesAtom(CURRENT_APP_ID), {
      tags: { type: 'CHECK_BOX', code: 'tags', label: 'タグ' },
    } as unknown as kintoneAPI.FieldProperties);
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'multi-select',
      fieldCode: 'tags',
      value: ['A'],
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('multi-select型: 選択が空の場合は絞り込まない', () => {
    const rows = [buildRow('1', { tags: checkBoxField(['A']) })];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'multi-select', fieldCode: 'tags' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'multi-select',
      fieldCode: 'tags',
      value: [],
    });

    expect(store.get(filteredTableRowsAtom)).toBe(rows);
  });

  test('month型: 値の年月部分で前方一致する', () => {
    const rows = [
      buildRow('1', { deadline: dateField('2026-06-10') }),
      buildRow('2', { deadline: dateField('2026-07-01') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'month', fieldCode: 'deadline' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'month',
      fieldCode: 'deadline',
      value: '2026-06-15',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('year型: 値の年部分で一致する', () => {
    const rows = [
      buildRow('1', { deadline: dateField('2026-06-10') }),
      buildRow('2', { deadline: dateField('2025-06-10') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'year', fieldCode: 'deadline' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'year',
      fieldCode: 'deadline',
      value: '2026-01-01',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('month型: DATETIME(UTC保持)はローカルタイムゾーン基準の年月で判定する', () => {
    // JST環境では 2026-02-28T23:00:00Z は「2026/03/01 08:00」と表示されるため、
    // 「2026-03」の月検索に一致しなければならない（生UTC文字列の部分一致では漏れていた）。
    const rows = [
      buildRow('1', { deadline: dateTimeField('2026-02-28T23:00:00Z') }),
      buildRow('2', { deadline: dateTimeField('2026-03-31T20:00:00Z') }), // JST 2026/04/01 05:00
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'month', fieldCode: 'deadline' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'month',
      fieldCode: 'deadline',
      value: '2026-03',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('year型: DATETIME(UTC保持)はローカルタイムゾーン基準の年で判定する', () => {
    // JST環境では 2025-12-31T23:00:00Z は「2026/01/01 08:00」と表示されるため、
    // 「2026」の年検索に一致しなければならない。
    const rows = [
      buildRow('1', { deadline: dateTimeField('2025-12-31T23:00:00Z') }),
      buildRow('2', { deadline: dateTimeField('2026-12-31T20:00:00Z') }), // JST 2027/01/01 05:00
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'year', fieldCode: 'deadline' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'year',
      fieldCode: 'deadline',
      value: '2026',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('クイック検索と絞り込み条件は同時に適用される', () => {
    const rows = [
      buildRow('1', { name: textField('りんご'), status: textField('対応中') }),
      buildRow('2', { name: textField('りんご'), status: textField('対応完了') }),
      buildRow('3', { name: textField('みかん'), status: textField('対応中') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'autocomplete', fieldCode: 'status' }],
      },
    });
    store.set(searchTextAtom, 'りんご');
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'autocomplete',
      fieldCode: 'status',
      value: '対応中',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });
});

describe('filteredTableRowsAtom: 絞り込み検索条件(text)の正規化キャッシュ', () => {
  afterEach(() => {
    vi.mocked(getYuruChara).mockClear();
  });

  const setTextCondition = (store: ReturnType<typeof createStore>, value: string) =>
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'name',
      value,
    });

  const setupTextCondition = (rows: TableRow[], condition: Partial<PluginCondition> = {}) =>
    setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'text', fieldCode: 'name' }],
        ...condition,
      },
    });

  test('入力値が変わっても、レコードのフィールド値は1度しか正規化しない', () => {
    const rows = [
      buildRow('1', { name: textField('Apple') }),
      buildRow('2', { name: textField('Banana') }),
    ];
    const { store } = setupTextCondition(rows);
    setTextCondition(store, 'a');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);

    vi.mocked(getYuruChara).mockClear();
    setTextCondition(store, 'ap');

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    const normalizedInputs = vi.mocked(getYuruChara).mock.calls.map(([input]) => input);
    expect(normalizedInputs).not.toContain('Apple');
    expect(normalizedInputs).not.toContain('Banana');
  });

  test('レコードを更新した後は、更新後の値で判定する', () => {
    const rows = [buildRow('1', { name: textField('りんご') })];
    const { store } = setupTextCondition(rows);
    setTextCondition(store, 'りんご');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    // 一覧の更新処理と同じく、更新した行はレコードのオブジェクトごと差し替える
    store.set(allTableRowsAtom, [buildRow('1', { name: textField('みかん') })]);

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual([]);
    setTextCondition(store, 'みかん');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('大文字・小文字を区別する設定に変えると、判定が変わる', () => {
    const rows = [buildRow('1', { name: textField('Apple') })];
    const { store, condition } = setupTextCondition(rows);
    setTextCondition(store, 'apple');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    store.set(pluginConditionAtom, { ...condition, isCaseSensitive: true });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual([]);
  });
});

describe('autocompleteValuesAtom', () => {
  test('自アプリのフィールドの値を重複なく返す', () => {
    const rows = [
      buildRow('1', { status: textField('対応中') }),
      buildRow('2', { status: textField('対応中') }),
      buildRow('3', { status: textField('対応完了') }),
    ];
    const { store } = setup({ rows });

    expect(
      store.get(autocompleteValuesAtom({ fieldCode: 'status', joinConditionId: null }))
    ).toEqual(['対応中', '対応完了']);
  });
});

describe('displayingTableRowsAtom: ページネーション', () => {
  test('チャンクサイズとページ番号に応じて行を切り出す', () => {
    const rows = [...Array(5)].map((_, i) =>
      buildRow(String(i + 1), { name: textField(`record-${i + 1}`) })
    );
    const { store } = setup({ rows });
    store.set(paginationChunkAtom, 2);

    store.set(paginationIndexAtom, 1);
    expect(recordIds(store.get(displayingTableRowsAtom))).toEqual(['1', '2']);

    store.set(paginationIndexAtom, 3);
    expect(recordIds(store.get(displayingTableRowsAtom))).toEqual(['5']);

    expect(store.get(tableRowLengthAtom)).toBe(5);
  });

  test('ページ数が減って選択中のページが無くなった場合は、最終ページを表示する', () => {
    const rows = [...Array(5)].map((_, i) =>
      buildRow(String(i + 1), { name: textField(`record-${i + 1}`) })
    );
    const { store } = setup({ rows });
    store.set(paginationChunkAtom, 2);
    store.set(paginationIndexAtom, 3);

    // 最終ページの最後の1件が削除された
    store.set(allTableRowsAtom, rows.slice(0, 4));

    expect(store.get(currentPaginationIndexAtom)).toBe(2);
    expect(recordIds(store.get(displayingTableRowsAtom))).toEqual(['3', '4']);
  });

  test('表示する行が無い場合は1ページ目とする', () => {
    const { store } = setup({ rows: [] });
    store.set(paginationIndexAtom, 4);

    expect(store.get(currentPaginationIndexAtom)).toBe(1);
  });
});

describe('unfilteredTableRowLengthAtom', () => {
  test('検索条件が何もない場合は tableRowLengthAtom と同じ件数を返す', () => {
    const rows = [
      buildRow('1', { name: textField('りんご') }),
      buildRow('2', { name: textField('みかん') }),
    ];
    const { store } = setup({ rows });

    expect(store.get(unfilteredTableRowLengthAtom)).toBe(2);
    expect(store.get(unfilteredTableRowLengthAtom)).toBe(store.get(tableRowLengthAtom));
  });

  test('クイック検索で絞り込まれても、絞り込み前の総数を維持する', () => {
    const rows = [
      buildRow('1', { name: textField('りんごジュース') }),
      buildRow('2', { name: textField('みかんジュース') }),
    ];
    const { store } = setup({ rows });

    store.set(searchTextAtom, 'りんご');

    expect(store.get(tableRowLengthAtom)).toBe(1);
    expect(store.get(unfilteredTableRowLengthAtom)).toBe(2);
  });

  test('絞り込み検索条件で全件除外されても、絞り込み前の総数を維持する', () => {
    const rows = [
      buildRow('1', { name: textField('りんご'), status: textField('対応中') }),
      buildRow('2', { name: textField('みかん'), status: textField('対応完了') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        extractedInputs: [{ ...getNewExtractedInput(), type: 'autocomplete', fieldCode: 'status' }],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'autocomplete',
      fieldCode: 'status',
      value: '未対応',
    });

    expect(store.get(tableRowLengthAtom)).toBe(0);
    expect(store.get(unfilteredTableRowLengthAtom)).toBe(2);
  });
});

describe('isAwaitingSearchAtom: 検索条件が入力されるまでレコードを表示しない', () => {
  const rows = [
    buildRow('1', { name: textField('りんご'), status: textField('対応中') }),
    buildRow('2', { name: textField('みかん'), status: textField('対応完了') }),
  ];

  test('設定が無効な場合は、検索条件が未入力でも全件を表示する', () => {
    const { store } = setup({ rows, condition: { isHiddenUntilSearched: false } });

    expect(store.get(isAwaitingSearchAtom)).toBe(false);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);
  });

  test('設定が有効で検索条件が未入力の場合は、絞り込み結果を0件にする', () => {
    const { store } = setup({ rows, condition: { isHiddenUntilSearched: true } });

    expect(store.get(isAwaitingSearchAtom)).toBe(true);
    expect(store.get(filteredTableRowsAtom)).toEqual([]);
    expect(store.get(tableRowLengthAtom)).toBe(0);
    expect(store.get(unfilteredTableRowLengthAtom)).toBe(2);
  });

  test('空白だけのクイック検索は、検索条件として扱わない', () => {
    const { store } = setup({ rows, condition: { isHiddenUntilSearched: true } });

    store.set(searchTextAtom, ' 　 ');

    expect(store.get(isAwaitingSearchAtom)).toBe(true);
    expect(store.get(filteredTableRowsAtom)).toEqual([]);
  });

  test('クイック検索を入力すると絞り込み結果を表示し、消すと再び0件にする', () => {
    const { store } = setup({ rows, condition: { isHiddenUntilSearched: true } });

    store.set(searchTextAtom, 'りんご');
    expect(store.get(isAwaitingSearchAtom)).toBe(false);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    store.set(searchTextAtom, '');
    expect(store.get(isAwaitingSearchAtom)).toBe(true);
    expect(store.get(filteredTableRowsAtom)).toEqual([]);
  });

  test('追加の検索フォームに値があれば、絞り込み結果を表示する', () => {
    const { store } = setup({
      rows,
      condition: {
        isHiddenUntilSearched: true,
        extractedInputs: [{ ...getNewExtractedInput(), type: 'autocomplete', fieldCode: 'status' }],
      },
    });
    expect(store.get(isAwaitingSearchAtom)).toBe(true);

    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'autocomplete',
      fieldCode: 'status',
      value: '対応完了',
    });

    expect(store.get(isAwaitingSearchAtom)).toBe(false);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2']);
  });
});

describe('awaitingSearchReasonAtom: 検索待ちの理由', () => {
  test('設定が無効な場合は null', () => {
    const { store } = setup({ condition: { isHiddenUntilSearched: false } });

    expect(store.get(awaitingSearchReasonAtom)).toBeNull();
  });

  test('検索条件が未入力の場合は input', () => {
    const { store } = setup({
      rows: [buildRow('1', { key: textField('K1') })],
      condition: { isHiddenUntilSearched: true },
    });

    expect(store.get(awaitingSearchReasonAtom)).toBe('input');
  });
});
