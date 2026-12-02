import {
  type GetYuruCharaOptions,
  getYuruChara,
  type kintoneAPI,
  sortField,
} from '@konomi-app/kintone-utilities';
import { createStore } from 'jotai';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { getQuickSearchString } from '@/lib/kintone';
import {
  getNewCondition,
  getNewExtractedInput,
  getNewJoinCondition,
  getNewViewField,
} from '@/lib/plugin';
import type { PluginCondition, PluginExtractedInput } from '@/schema/plugin-config';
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
  joinedAppRecordsAtom,
  joinedRecordsStatusAtom,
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

const buildJoinedRecord = (
  id: string,
  fields: Record<string, kintoneAPI.Field>
): kintoneAPI.RecordData => ({
  $id: { type: '__ID__', value: id },
  ...fields,
});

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
  test('文字列フィールドを五十音順にソートする', () => {
    const rows = [
      buildRow('1', { name: textField('い') }),
      buildRow('2', { name: textField('う') }),
      buildRow('3', { name: textField('あ') }),
    ];
    const { store } = setup({ rows });

    store.set(sortingAtom, { field: 'name', order: 'asc' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['3', '1', '2']);

    store.set(sortingAtom, { field: 'name', order: 'desc' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1', '3']);
  });

  test('NUMBER フィールドは辞書順ではなく数値としてソートする', () => {
    const rows = [
      buildRow('1', { price: numberField('10') }),
      buildRow('2', { price: numberField('2') }),
      buildRow('3', { price: numberField('1') }),
    ];
    const { store } = setup({ rows });

    store.set(sortingAtom, { field: 'price', order: 'asc' });

    // 辞書順なら '1' < '10' < '2' になるが、数値順で 1 < 2 < 10 となること
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['3', '2', '1']);
  });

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

describe('filteredTableRowsAtom: アプリ間結合', () => {
  const buildJoinSetup = () => {
    const joinCondition = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
    };
    const rows = [
      buildRow('1', { key: textField('K1'), name: textField('りんご') }),
      buildRow('2', { key: textField('K2'), name: textField('みかん') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [joinCondition],
        viewFields: [{ ...getNewViewField(), fieldCode: 'partner', joinConditionId: 'j1' }],
      },
    });
    return { store, rows };
  };

  test('結合キーが一致する結合先レコードを行に付与する', () => {
    const { store } = buildJoinSetup();
    const dstRecord = buildJoinedRecord('100', {
      key: textField('K1'),
      partner: textField('青森農園'),
    });
    store.set(joinedAppRecordsAtom('j1'), [dstRecord]);

    const [first, second] = store.get(filteredTableRowsAtom);
    expect(first?.joined.j1).toEqual([dstRecord]);
    expect(second?.joined.j1).toEqual([]);
  });

  test('結合先レコードの値でもクイック検索できる', () => {
    const { store } = buildJoinSetup();
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
    ]);

    store.set(searchTextAtom, '青森');

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('1:1モードで結合キーが重複する場合は最初の結合先レコードのみを採用する', () => {
    const { store } = buildJoinSetup();
    const firstRecord = buildJoinedRecord('100', { key: textField('K1') });
    const duplicated = buildJoinedRecord('101', { key: textField('K1') });
    store.set(joinedAppRecordsAtom('j1'), [firstRecord, duplicated]);

    const [first] = store.get(filteredTableRowsAtom);
    expect(first?.joined.j1).toEqual([firstRecord]);
  });

  test('1:nモード(isMultipleRowsEnabled: true)では結合キーに一致する全レコードを保持し、2件目以降も検索できる', () => {
    const joinCondition = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
      isMultipleRowsEnabled: true,
    };
    const rows = [
      buildRow('1', { key: textField('K1'), name: textField('りんご') }),
      buildRow('2', { key: textField('K2'), name: textField('みかん') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [joinCondition],
        viewFields: [{ ...getNewViewField(), fieldCode: 'partner', joinConditionId: 'j1' }],
        extractedInputs: [
          { ...getNewExtractedInput(), type: 'text', fieldCode: 'partner', joinConditionId: 'j1' },
        ],
      },
    });
    const r1 = buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') });
    const r2 = buildJoinedRecord('101', { key: textField('K1'), partner: textField('弘前農園') });
    store.set(joinedAppRecordsAtom('j1'), [r1, r2]);
    store.set(areAllRecordsReadyAtom('2'), true);

    const [first, second] = store.get(filteredTableRowsAtom);
    expect(first?.joined.j1).toEqual([r1, r2]);
    expect(second?.joined.j1).toEqual([]);

    // 親レコードの値 + 2件目の結合先レコードの値で AND クイック検索できる
    store.set(searchTextAtom, 'りんご 弘前');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    // 追加の検索フォームでも 2 件目の結合先レコードに一致すれば親レコードがヒットし、全結合先を保持する
    store.set(searchTextAtom, '');
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '弘前',
    });
    const matched = store.get(filteredTableRowsAtom);
    expect(recordIds(matched)).toEqual(['1']);
    expect(matched[0]?.joined.j1).toEqual([r1, r2]);
  });

  test('1:nモードの結合先列はヘッダーソートの対象外とする', () => {
    const joinCondition = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
      isMultipleRowsEnabled: true,
    };
    const rows = [
      buildRow('1', { key: textField('K1'), name: textField('りんご') }),
      buildRow('2', { key: textField('K2'), name: textField('みかん') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [joinCondition],
        viewFields: [{ ...getNewViewField(), fieldCode: 'partner', joinConditionId: 'j1' }],
      },
    });
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('う') }),
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('あ') }),
    ]);

    store.set(sortingAtom, { field: 'partner', order: 'asc', joinConditionId: 'j1' });

    // 1:n 結合列では並び替えを行わず元の順序を維持する
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);
  });

  test('結合先レコードが未取得の間は行オブジェクトを再生成しない (参照が同一)', () => {
    const { store, rows } = buildJoinSetup();

    expect(store.get(filteredTableRowsAtom)).toBe(rows);
  });

  test('結合先アプリのフィールド(文字列)でヘッダーソートできる', () => {
    const { store } = buildJoinSetup();
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') }),
    ]);

    store.set(sortingAtom, { field: 'partner', order: 'asc', joinConditionId: 'j1' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);

    store.set(sortingAtom, { field: 'partner', order: 'desc', joinConditionId: 'j1' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1']);
  });

  test('結合先アプリのフィールド(数値)を数値としてソートする', () => {
    const { store } = buildJoinSetup();
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), amount: numberField('10') }),
      buildJoinedRecord('200', { key: textField('K2'), amount: numberField('2') }),
    ]);

    store.set(sortingAtom, { field: 'amount', order: 'asc', joinConditionId: 'j1' });

    // 辞書順なら '10' < '2' だが、数値順で 2 < 10 となること
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1']);
  });

  test('結合先レコードが無い行を含めても結合先フィールドでソートでき、例外を投げない', () => {
    const { store } = buildJoinSetup();
    // K1 のみ結合先レコードを用意し、K2(row 2)は結合先なし(joined.j1 === null)
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
    ]);

    // 結合先フィールドでソートしても getFieldValueAsString(undefined) で落ちないこと
    expect(() =>
      store.set(sortingAtom, { field: 'partner', order: 'asc', joinConditionId: 'j1' })
    ).not.toThrow();

    // 結合先が無い行は空文字キーとして扱われ、昇順では先頭に並ぶ
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1']);
  });

  test('同名フィールドでも joinConditionId が異なれば自アプリの値ではなく結合先の値でソートする', () => {
    const { store } = buildJoinSetup();
    // 自アプリ側の name は ['りんご'(K1), 'みかん'(K2)] (buildJoinSetup)
    // 結合先の name を逆順の優先度になるよう設定する
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), name: textField('う') }),
      buildJoinedRecord('200', { key: textField('K2'), name: textField('あ') }),
    ]);

    store.set(sortingAtom, { field: 'name', order: 'asc', joinConditionId: 'j1' });

    // 結合先の name (K2='あ' < K1='う') を基準に並ぶこと
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1']);
  });
});

describe('filteredTableRowsAtom: 結合先レコードの読み込み中の再計算', () => {
  afterEach(() => {
    vi.mocked(getYuruChara).mockClear();
    vi.mocked(sortField).mockClear();
  });

  const setupJoin = () => {
    const joinCondition = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
    };
    const rows = [
      buildRow('1', { key: textField('K1'), price: numberField('10') }),
      buildRow('2', { key: textField('K2'), price: numberField('30') }),
      buildRow('3', { key: textField('K3'), price: numberField('20') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [joinCondition],
        viewFields: [{ ...getNewViewField(), fieldCode: 'partner', joinConditionId: 'j1' }],
      },
    });
    store.set(defaultSortConditionAtom, [{ field: 'price', order: 'desc' }]);
    store.set(areAllRecordsReadyAtom(CURRENT_APP_ID), true);
    const k1 = buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') });
    const k2 = buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') });
    return { store, rows, k1, k2 };
  };

  const rowById = (rows: TableRow[], id: string) =>
    rows.find((row) => row.record.$id?.value === id);

  test('結合先の塊を追記しても、結合先が変わらない行の参照を保つ', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1]);
    const before = store.get(filteredTableRowsAtom);

    store.set(joinedAppRecordsAtom('j1'), (prev) => [...prev, k2]);
    const after = store.get(filteredTableRowsAtom);

    expect(rowById(after, '1')).toBe(rowById(before, '1'));
    expect(rowById(after, '3')).toBe(rowById(before, '3'));
    expect(rowById(after, '2')).not.toBe(rowById(before, '2'));
    expect(rowById(after, '2')?.joined.j1).toEqual([k2]);
  });

  test('1:nモードで結合先の塊を追記しても、結合先一覧が変わらない行と配列の参照を保ち、変更行の前配列を破壊しない', () => {
    const { store, k1, k2 } = setupJoin();
    const condition = store.get(pluginConditionAtom) as PluginCondition;
    store.set(pluginConditionAtom, {
      ...condition,
      joinConditions: condition.joinConditions.map((j) => ({ ...j, isMultipleRowsEnabled: true })),
    });
    const k1b = buildJoinedRecord('101', { key: textField('K1'), partner: textField('弘前農園') });
    store.set(joinedAppRecordsAtom('j1'), [k1, k1b]);
    const before = store.get(filteredTableRowsAtom);
    const beforeK1Array = rowById(before, '1')?.joined.j1;

    // K2 の新規追加 + K1 への3件目追記
    const k1c = buildJoinedRecord('102', { key: textField('K1'), partner: textField('八戸農園') });
    store.set(joinedAppRecordsAtom('j1'), (prev) => [...prev, k2, k1c]);
    const after = store.get(filteredTableRowsAtom);

    // K1 の配列はコピーオンライトで差し替わり、前の配列参照は破壊されない
    expect(beforeK1Array).toEqual([k1, k1b]);
    expect(rowById(after, '1')?.joined.j1).toEqual([k1, k1b, k1c]);
    expect(rowById(after, '1')?.joined.j1).not.toBe(beforeK1Array);
    // 変更のない行(3)は参照維持
    expect(rowById(after, '3')).toBe(rowById(before, '3'));
    expect(rowById(after, '2')?.joined.j1).toEqual([k2]);

    // 結合先レコード1件のみ差し替え更新(インライン編集相当)しても、未変更キー(K2)の配列参照は保たれる
    const beforeUpdate = after;
    const updatedK1 = { ...k1, partner: textField('津軽農園') };
    store.set(joinedAppRecordsAtom('j1'), [updatedK1, k1b, k2, k1c]);
    const afterUpdate = store.get(filteredTableRowsAtom);

    expect(rowById(afterUpdate, '1')?.joined.j1).toEqual([updatedK1, k1b, k1c]);
    expect(rowById(afterUpdate, '2')).toBe(rowById(beforeUpdate, '2'));
    expect(rowById(afterUpdate, '2')?.joined.j1).toBe(rowById(beforeUpdate, '2')?.joined.j1);
  });

  test('結合先の塊を追記しても、既定ソートを計算し直さない', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1]);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);
    vi.mocked(sortField).mockClear();

    store.set(joinedAppRecordsAtom('j1'), (prev) => [...prev, k2]);

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);
    expect(sortField).not.toHaveBeenCalled();
  });

  test('1:1モードで結合先の塊を追記しても、届いている結合先レコードを正規化し直さない', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1]);
    store.get(filteredTableRowsAtom);
    vi.mocked(getYuruChara).mockClear();

    store.set(joinedAppRecordsAtom('j1'), (prev) => [...prev, k2]);
    store.set(searchTextAtom, '青森');

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    const normalizedInputs = vi.mocked(getYuruChara).mock.calls.map(([input]) => input);
    expect(normalizedInputs.some((input) => input.includes('青森農園'))).toBe(false);
    expect(normalizedInputs.some((input) => input.includes('和歌山農園'))).toBe(true);
  });

  test('1:nモードでは未検索時に結合先レコードを正規化せず、検索後に追記してもキャッシュ済みを再正規化しない', () => {
    const { store, k1, k2 } = setupJoin();
    const condition = store.get(pluginConditionAtom) as PluginCondition;
    store.set(pluginConditionAtom, {
      ...condition,
      joinConditions: condition.joinConditions.map((j) => ({ ...j, isMultipleRowsEnabled: true })),
    });
    vi.mocked(getYuruChara).mockClear();

    store.set(joinedAppRecordsAtom('j1'), [k1]);
    store.get(filteredTableRowsAtom);
    // 未検索時は 1:n 結合先レコードの同期正規化を行わない
    const initialInputs = vi.mocked(getYuruChara).mock.calls.map(([input]) => input);
    expect(initialInputs.some((input) => input.includes('青森農園'))).toBe(false);

    // 初回検索で k1 を正規化してキャッシュする
    store.set(searchTextAtom, '青森');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    vi.mocked(getYuruChara).mockClear();

    // 塊を追記して再検索しても、キャッシュ済みの k1 は再正規化せず新規の k2 のみ正規化する
    store.set(joinedAppRecordsAtom('j1'), (prev) => [...prev, k2]);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    const normalizedInputs = vi.mocked(getYuruChara).mock.calls.map(([input]) => input);
    expect(normalizedInputs.some((input) => input.includes('青森農園'))).toBe(false);
    expect(normalizedInputs.some((input) => input.includes('和歌山農園'))).toBe(true);
  });

  test('結合先レコードを更新すると、その行だけ作り直し、新しい値で検索できる', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1, k2]);
    const before = store.get(filteredTableRowsAtom);

    const updatedK1 = { ...k1, partner: textField('弘前農園') };
    store.set(joinedAppRecordsAtom('j1'), [updatedK1, k2]);
    const after = store.get(filteredTableRowsAtom);

    expect(rowById(after, '1')?.joined.j1).toEqual([updatedK1]);
    expect(rowById(after, '2')).toBe(rowById(before, '2'));
    store.set(searchTextAtom, '弘前');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    store.set(searchTextAtom, '青森');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual([]);
  });

  test('既定ソートと、結合先の列でのユーザーソートを組み合わせられる', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1, k2]);
    // 既定ソート(price 降順)の結果
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);

    // 結合先の列で並べ替える。結合先が無い行(3)は空文字として先頭に並ぶ
    // (Intl.Collator('ja') では「青森農園」が「和歌山農園」より前になる)
    store.set(sortingAtom, { field: 'partner', order: 'asc', joinConditionId: 'j1' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['3', '1', '2']);

    store.set(sortingAtom, { field: 'partner', order: 'desc', joinConditionId: 'j1' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '1', '3']);

    // ユーザーソートを解除すると既定ソートの順に戻る
    store.set(sortingAtom, { field: '', order: 'asc' });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['2', '3', '1']);
  });

  test('正規化の設定を変えると、結合先レコードの検索用文字列を作り直す', () => {
    const { store, k1 } = setupJoin();
    const apple = { ...k1, partner: textField('Apple農園') };
    store.set(joinedAppRecordsAtom('j1'), [apple]);
    store.set(searchTextAtom, 'apple');
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
    const condition = store.get(pluginConditionAtom) as PluginCondition;

    store.set(pluginConditionAtom, { ...condition, isCaseSensitive: true });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual([]);
  });

  test('結合設定を変えると、結合をやり直す', () => {
    const { store, k1, k2 } = setupJoin();
    store.set(joinedAppRecordsAtom('j1'), [k1, k2]);
    expect(rowById(store.get(filteredTableRowsAtom), '1')?.joined.j1).toEqual([k1]);
    const condition = store.get(pluginConditionAtom) as PluginCondition;

    store.set(pluginConditionAtom, {
      ...condition,
      joinConditions: condition.joinConditions.map((j) => ({ ...j, dstKeyFieldCode: 'partner' })),
    });

    expect(rowById(store.get(filteredTableRowsAtom), '1')?.joined.j1).toEqual([]);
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

  test('同じフィールドコードでも、結合先レコードの値は自アプリの値と区別して判定する', () => {
    const joinCondition = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
    };
    const rows = [buildRow('1', { key: textField('K1'), name: textField('りんご') })];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [joinCondition],
        extractedInputs: [
          { ...getNewExtractedInput(), type: 'text', fieldCode: 'name' },
          { ...getNewExtractedInput(), type: 'text', fieldCode: 'name', joinConditionId: 'j1' },
        ],
      },
    });
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), name: textField('青森農園') }),
    ]);
    store.set(areAllRecordsReadyAtom('2'), true);
    setTextCondition(store, 'りんご');
    store.set(extractedSearchConditionsAtom(1), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'name',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);

    store.set(extractedSearchConditionsAtom(1), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'name',
      joinConditionId: 'j1',
      value: 'りんご',
    });
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual([]);
  });
});

describe('filteredTableRowsAtom: 結合先アプリのフィールドによる絞り込み', () => {
  const JOIN_CONDITION = {
    ...getNewJoinCondition(),
    id: 'j1',
    srcKeyFieldCode: 'key',
    dstAppId: '2',
    dstKeyFieldCode: 'key',
  };

  /**
   * 一覧の表示フィールドとしては結合先フィールドを使わず、
   * 追加の検索フォームだけが結合設定を参照する構成
   */
  const setupJoinedExtractedInput = (
    input: Partial<PluginExtractedInput> & { fieldCode: string }
  ) => {
    const rows = [
      buildRow('1', { key: textField('K1'), name: textField('りんご') }),
      buildRow('2', { key: textField('K2'), name: textField('みかん') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        joinConditions: [JOIN_CONDITION],
        viewFields: [{ ...getNewViewField(), fieldCode: 'name' }],
        extractedInputs: [
          { ...getNewExtractedInput(), joinConditionId: 'j1', type: 'text', ...input },
        ],
      },
    });
    /** 結合先アプリのレコード取得が完了した状態にする */
    const completeJoinedRecordsLoading = () => {
      store.set(areAllRecordsReadyAtom(JOIN_CONDITION.dstAppId), true);
    };
    return { store, rows, completeJoinedRecordsLoading };
  };

  test('結合先アプリのフィールドを対象に絞り込める', () => {
    const { store, completeJoinedRecordsLoading } = setupJoinedExtractedInput({
      fieldCode: 'partner',
    });
    completeJoinedRecordsLoading();
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') }),
    ]);
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('結合キーに一致する結合先レコードが無い行は除外する', () => {
    const { store, completeJoinedRecordsLoading } = setupJoinedExtractedInput({
      fieldCode: 'partner',
    });
    completeJoinedRecordsLoading();
    // K2 の結合先レコードは存在しない
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
    ]);
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '農園',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('結合先レコードの取得前は絞り込みを保留し、全行を素通しする', () => {
    const { store } = setupJoinedExtractedInput({ fieldCode: 'partner' });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);
  });

  test('結合先レコードの取得途中(一部のチャンクのみ到着)でも絞り込みを保留する', () => {
    const { store, completeJoinedRecordsLoading } = setupJoinedExtractedInput({
      fieldCode: 'partner',
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '農園',
    });

    // K1 の結合先レコードのみ到着した状態。K2 の行は結合先が未到着のため、
    // ここで絞り込むと一覧が一時的に空に近くなってしまう
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
    ]);

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);

    // 取得完了後は残りのチャンクも反映され、絞り込みが適用される
    store.set(joinedAppRecordsAtom('j1'), (prev) => [
      ...prev,
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') }),
    ]);
    completeJoinedRecordsLoading();

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);

    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });

  test('参照先の結合設定が無効な場合は条件を無視する', () => {
    const rows = [
      buildRow('1', { key: textField('K1'), name: textField('りんご') }),
      buildRow('2', { key: textField('K2'), name: textField('みかん') }),
    ];
    const { store } = setup({
      rows,
      condition: {
        // 結合設定そのものが削除された状態
        joinConditions: [],
        extractedInputs: [
          { ...getNewExtractedInput(), type: 'text', fieldCode: 'partner', joinConditionId: 'j1' },
        ],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1', '2']);
  });

  test('multi-select型: 結合先アプリのフィールド定義を参照して複数値フィールドとして判定する', () => {
    const { store, completeJoinedRecordsLoading } = setupJoinedExtractedInput({
      fieldCode: 'tags',
      type: 'multi-select',
    });
    completeJoinedRecordsLoading();
    // 自アプリ側に同名の別タイプのフィールドがあっても、結合先アプリの定義が使われること
    store.set(fieldPropertiesAtom(CURRENT_APP_ID), {
      tags: { type: 'SINGLE_LINE_TEXT', code: 'tags', label: 'タグ' },
    } as unknown as kintoneAPI.FieldProperties);
    store.set(fieldPropertiesAtom('2'), {
      tags: { type: 'CHECK_BOX', code: 'tags', label: 'タグ' },
    } as unknown as kintoneAPI.FieldProperties);
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), tags: checkBoxField(['A', 'B']) }),
      buildJoinedRecord('200', { key: textField('K2'), tags: checkBoxField(['C']) }),
    ]);
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'multi-select',
      fieldCode: 'tags',
      joinConditionId: 'j1',
      value: ['A'],
    });

    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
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

  test('結合先アプリのフィールドの値は結合先レコードから抽出する', () => {
    const { store } = setup({
      rows: [buildRow('1', { key: textField('K1') })],
      condition: {
        joinConditions: [
          {
            ...getNewJoinCondition(),
            id: 'j1',
            srcKeyFieldCode: 'key',
            dstAppId: '2',
            dstKeyFieldCode: 'key',
          },
        ],
        extractedInputs: [
          {
            ...getNewExtractedInput(),
            type: 'autocomplete',
            fieldCode: 'partner',
            joinConditionId: 'j1',
          },
        ],
      },
    });
    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') }),
    ]);

    expect(
      store.get(autocompleteValuesAtom({ fieldCode: 'partner', joinConditionId: 'j1' }))
    ).toEqual(['青森農園', '和歌山農園']);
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

  test('結合先の取得中で保留している条件しかない場合は、全件を素通しせず0件のままにする', () => {
    const JOIN_CONDITION = {
      ...getNewJoinCondition(),
      id: 'j1',
      srcKeyFieldCode: 'key',
      dstAppId: '2',
      dstKeyFieldCode: 'key',
    };
    const joinedRows = [
      buildRow('1', { key: textField('K1') }),
      buildRow('2', { key: textField('K2') }),
    ];
    const { store } = setup({
      rows: joinedRows,
      condition: {
        isHiddenUntilSearched: true,
        joinConditions: [JOIN_CONDITION],
        extractedInputs: [
          { ...getNewExtractedInput(), joinConditionId: 'j1', type: 'text', fieldCode: 'partner' },
        ],
      },
    });
    store.set(extractedSearchConditionsAtom(0), {
      ...getNewExtractedInput(),
      type: 'text',
      fieldCode: 'partner',
      joinConditionId: 'j1',
      value: '青森',
    });

    expect(store.get(isAwaitingSearchAtom)).toBe(true);
    expect(store.get(filteredTableRowsAtom)).toEqual([]);

    store.set(joinedAppRecordsAtom('j1'), [
      buildJoinedRecord('100', { key: textField('K1'), partner: textField('青森農園') }),
      buildJoinedRecord('200', { key: textField('K2'), partner: textField('和歌山農園') }),
    ]);
    store.set(areAllRecordsReadyAtom(JOIN_CONDITION.dstAppId), true);

    expect(store.get(isAwaitingSearchAtom)).toBe(false);
    expect(recordIds(store.get(filteredTableRowsAtom))).toEqual(['1']);
  });
});

describe('awaitingSearchReasonAtom: 検索待ちの理由', () => {
  const JOIN_CONDITION = {
    ...getNewJoinCondition(),
    id: 'j1',
    srcKeyFieldCode: 'key',
    dstAppId: '2',
    dstKeyFieldCode: 'key',
  };

  const setupJoined = () => {
    const { store } = setup({
      rows: [buildRow('1', { key: textField('K1') })],
      condition: {
        isHiddenUntilSearched: true,
        joinConditions: [JOIN_CONDITION],
        extractedInputs: [
          { ...getNewExtractedInput(), joinConditionId: 'j1', type: 'text', fieldCode: 'partner' },
        ],
      },
    });
    const inputJoinedCondition = () =>
      store.set(extractedSearchConditionsAtom(0), {
        ...getNewExtractedInput(),
        type: 'text',
        fieldCode: 'partner',
        joinConditionId: 'j1',
        value: '青森',
      });
    return { store, inputJoinedCondition };
  };

  test('設定が無効な場合は null', () => {
    const { store } = setup({ condition: { isHiddenUntilSearched: false } });

    expect(store.get(awaitingSearchReasonAtom)).toBeNull();
  });

  test('検索条件が未入力の場合は input', () => {
    const { store } = setupJoined();

    expect(store.get(awaitingSearchReasonAtom)).toBe('input');
  });

  test('入力された条件が結合先の取得待ちで保留されている場合は loading', () => {
    const { store, inputJoinedCondition } = setupJoined();
    inputJoinedCondition();

    expect(store.get(awaitingSearchReasonAtom)).toBe('loading');
  });

  test('入力された条件が参照する結合先の取得に失敗した場合は reload', () => {
    const { store, inputJoinedCondition } = setupJoined();
    inputJoinedCondition();
    store.set(joinedRecordsStatusAtom('j1'), 'failed');

    expect(store.get(awaitingSearchReasonAtom)).toBe('reload');
    expect(store.get(filteredTableRowsAtom)).toEqual([]);
  });

  test('クイック検索を入力すれば、結合先の取得状況にかかわらず null', () => {
    const { store, inputJoinedCondition } = setupJoined();
    inputJoinedCondition();
    store.set(joinedRecordsStatusAtom('j1'), 'failed');
    store.set(searchTextAtom, 'K1');

    expect(store.get(awaitingSearchReasonAtom)).toBeNull();
  });
});
