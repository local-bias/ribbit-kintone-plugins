import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { describe, expect, test } from 'vitest';
import {
  buildColumnFieldInitialValue,
  buildColumnFieldUpdate,
  filterColumnFields,
  findStatusAction,
  getColumnOptionFromRecord,
  getColumnOptionFromValue,
  getColumnOptionsFromFieldProperty,
  getColumnOptionsFromRecords,
  getColumnUpdateStrategy,
  getStatusColumnOptions,
  isColumnFieldMovable,
  isColumnFieldType,
} from './column-field';

describe('isColumnFieldType', () => {
  test('従来から対応していた選択式・文字列フィールドを許可する', () => {
    expect(isColumnFieldType('DROP_DOWN')).toBe(true);
    expect(isColumnFieldType('RADIO_BUTTON')).toBe(true);
    expect(isColumnFieldType('SINGLE_LINE_TEXT')).toBe(true);
  });

  test('新たに対応したフィールドタイプを許可する', () => {
    for (const type of [
      'CHECK_BOX',
      'MULTI_SELECT',
      'USER_SELECT',
      'ORGANIZATION_SELECT',
      'GROUP_SELECT',
      'NUMBER',
      'CALC',
      'LINK',
      'DATE',
      'TIME',
      'DATETIME',
      'STATUS',
      'STATUS_ASSIGNEE',
      'CATEGORY',
      'CREATOR',
      'MODIFIER',
      'MULTI_LINE_TEXT',
    ]) {
      expect(isColumnFieldType(type), type).toBe(true);
    }
  });

  test('カラムとして意味をなさないフィールドタイプは許可しない', () => {
    for (const type of [
      'RECORD_NUMBER',
      'CREATED_TIME',
      'UPDATED_TIME',
      'RICH_TEXT',
      'FILE',
      'SUBTABLE',
      'GROUP',
      'REFERENCE_TABLE',
    ]) {
      expect(isColumnFieldType(type), type).toBe(false);
    }
  });
});

describe('filterColumnFields', () => {
  test('対応フィールドのみを残す', () => {
    const fields = [
      { code: 'text', label: 'テキスト', type: 'SINGLE_LINE_TEXT' },
      { code: 'file', label: '添付', type: 'FILE' },
      { code: 'user', label: '担当', type: 'USER_SELECT' },
    ] as unknown as kintoneAPI.FieldProperty[];

    expect(filterColumnFields(fields).map((field) => field.code)).toEqual(['text', 'user']);
  });
});

describe('getColumnUpdateStrategy / isColumnFieldMovable', () => {
  test('通常の書き込み可能フィールドはレコード更新で移動できる', () => {
    expect(getColumnUpdateStrategy('DROP_DOWN')).toBe('record');
    expect(getColumnUpdateStrategy('CHECK_BOX')).toBe('record');
    expect(getColumnUpdateStrategy('USER_SELECT')).toBe('record');
    expect(isColumnFieldMovable('DATE')).toBe(true);
  });

  test('ステータスフィールドはプロセス管理API経由で移動する', () => {
    expect(getColumnUpdateStrategy('STATUS')).toBe('status');
    expect(isColumnFieldMovable('STATUS')).toBe(true);
  });

  test('読み取り専用フィールドは移動できない', () => {
    for (const type of ['CALC', 'CATEGORY', 'CREATOR', 'MODIFIER', 'STATUS_ASSIGNEE']) {
      expect(getColumnUpdateStrategy(type), type).toBe('none');
      expect(isColumnFieldMovable(type), type).toBe(false);
    }
  });
});

describe('getColumnOptionFromValue', () => {
  test('文字列系はそのままキーとラベルになる', () => {
    expect(getColumnOptionFromValue('進行中', 'DROP_DOWN')).toEqual({
      key: '進行中',
      label: '進行中',
    });
    expect(getColumnOptionFromValue('2024-01-05', 'DATE')).toEqual({
      key: '2024-01-05',
      label: '2024-01-05',
    });
  });

  test('複数行テキストのラベルは1行に畳まれるがキーは元の値のまま', () => {
    expect(getColumnOptionFromValue('あ\nい  う', 'MULTI_LINE_TEXT')).toEqual({
      key: 'あ\nい  う',
      label: 'あ い う',
    });
  });

  test('文字列配列は先頭の値をカラムとして扱う', () => {
    expect(getColumnOptionFromValue(['A', 'B'], 'CHECK_BOX')).toEqual({ key: 'A', label: 'A' });
    expect(getColumnOptionFromValue([], 'MULTI_SELECT')).toEqual({ key: '', label: '' });
  });

  test('ユーザー選択はcodeをキー、nameをラベルにする', () => {
    expect(getColumnOptionFromValue([{ code: 'user1', name: '山田太郎' }], 'USER_SELECT')).toEqual({
      key: 'user1',
      label: '山田太郎',
    });
  });

  test('作成者は単一エンティティとして扱う', () => {
    expect(getColumnOptionFromValue({ code: 'user1', name: '山田太郎' }, 'CREATOR')).toEqual({
      key: 'user1',
      label: '山田太郎',
    });
  });

  test('値が未設定の場合は空のカラムになる', () => {
    expect(getColumnOptionFromValue(null, 'SINGLE_LINE_TEXT')).toEqual({ key: '', label: '' });
    expect(getColumnOptionFromValue(undefined, 'USER_SELECT')).toEqual({ key: '', label: '' });
  });
});

describe('getColumnOptionFromRecord', () => {
  test('レコードから該当フィールドの値を取り出す', () => {
    const record = {
      user: { type: 'USER_SELECT', value: [{ code: 'u1', name: '一郎' }] },
    } as unknown as kintoneAPI.RecordData;

    expect(getColumnOptionFromRecord(record, 'user', 'USER_SELECT')).toEqual({
      key: 'u1',
      label: '一郎',
    });
  });

  test('フィールドコードが空の場合は空のカラムを返す', () => {
    expect(getColumnOptionFromRecord({} as kintoneAPI.RecordData, '', 'DROP_DOWN')).toEqual({
      key: '',
      label: '',
    });
  });
});

describe('getColumnOptionsFromFieldProperty', () => {
  test('選択式フィールドはindex順の選択肢を返す', () => {
    const field = {
      code: 'status',
      label: 'ステータス',
      type: 'DROP_DOWN',
      options: {
        完了: { label: '完了', index: '2' },
        未着手: { label: '未着手', index: '0' },
        進行中: { label: '進行中', index: '1' },
      },
    } as unknown as kintoneAPI.FieldProperty;

    expect(getColumnOptionsFromFieldProperty(field)?.map((option) => option.key)).toEqual([
      '未着手',
      '進行中',
      '完了',
    ]);
  });

  test('チェックボックス・複数選択も選択肢を返す', () => {
    const field = {
      code: 'tags',
      label: 'タグ',
      type: 'CHECK_BOX',
      options: { A: { label: 'A', index: '0' }, B: { label: 'B', index: '1' } },
    } as unknown as kintoneAPI.FieldProperty;

    expect(getColumnOptionsFromFieldProperty(field)).toEqual([
      { key: 'A', label: 'A' },
      { key: 'B', label: 'B' },
    ]);
  });

  test('選択肢を持たないフィールドはnullを返す', () => {
    const field = {
      code: 'text',
      label: 'テキスト',
      type: 'SINGLE_LINE_TEXT',
    } as unknown as kintoneAPI.FieldProperty;

    expect(getColumnOptionsFromFieldProperty(field)).toBeNull();
    expect(getColumnOptionsFromFieldProperty(undefined)).toBeNull();
  });
});

describe('getColumnOptionsFromRecords', () => {
  const buildRecords = (values: unknown[], type: string): kintoneAPI.RecordData[] =>
    values.map((value) => ({ field: { type, value } })) as unknown as kintoneAPI.RecordData[];

  test('重複を除いて整列した選択肢を返す', () => {
    const records = buildRecords(['banana', 'apple', 'banana'], 'SINGLE_LINE_TEXT');
    expect(getColumnOptionsFromRecords(records, 'field', 'SINGLE_LINE_TEXT')).toEqual([
      { key: 'apple', label: 'apple' },
      { key: 'banana', label: 'banana' },
    ]);
  });

  test('数値は数値として整列する', () => {
    const records = buildRecords(['10', '2', '1'], 'NUMBER');
    expect(getColumnOptionsFromRecords(records, 'field', 'NUMBER').map((o) => o.key)).toEqual([
      '1',
      '2',
      '10',
    ]);
  });

  test('未設定値は選択肢に含めない', () => {
    const records = buildRecords(['a', '', null], 'SINGLE_LINE_TEXT');
    expect(getColumnOptionsFromRecords(records, 'field', 'SINGLE_LINE_TEXT')).toEqual([
      { key: 'a', label: 'a' },
    ]);
  });

  test('ユーザー選択はcodeで一意化しnameを表示する', () => {
    const records = buildRecords(
      [
        [{ code: 'u1', name: '一郎' }],
        [{ code: 'u1', name: '一郎' }],
        [{ code: 'u2', name: '二郎' }],
      ],
      'USER_SELECT'
    );
    expect(getColumnOptionsFromRecords(records, 'field', 'USER_SELECT')).toEqual([
      { key: 'u1', label: '一郎' },
      { key: 'u2', label: '二郎' },
    ]);
  });
});

describe('buildColumnFieldUpdate', () => {
  test('単一値フィールドは値をそのまま置き換える', () => {
    expect(
      buildColumnFieldUpdate({ fieldType: 'DROP_DOWN', targetKey: '完了', currentValue: '進行中' })
    ).toEqual({ value: '完了' });
  });

  test('未設定カラムへの移動は空文字を書き込む', () => {
    expect(
      buildColumnFieldUpdate({ fieldType: 'SINGLE_LINE_TEXT', targetKey: '', currentValue: 'a' })
    ).toEqual({ value: '' });
  });

  test('チェックボックスは対象の値だけ差し替え、他の選択は保持する', () => {
    expect(
      buildColumnFieldUpdate({
        fieldType: 'CHECK_BOX',
        targetKey: 'C',
        currentValue: ['A', 'B'],
      })
    ).toEqual({ value: ['C', 'B'] });
  });

  test('チェックボックスで既に選択済みの値へ移動しても重複しない', () => {
    expect(
      buildColumnFieldUpdate({
        fieldType: 'MULTI_SELECT',
        targetKey: 'B',
        currentValue: ['A', 'B'],
      })
    ).toEqual({ value: ['B'] });
  });

  test('チェックボックスで未設定カラムへ移動すると現在のカラム値のみ外れる', () => {
    expect(
      buildColumnFieldUpdate({ fieldType: 'CHECK_BOX', targetKey: '', currentValue: ['A', 'B'] })
    ).toEqual({ value: ['B'] });
  });

  test('ユーザー選択はcodeのみで更新値を組み立て、他の選択は保持する', () => {
    expect(
      buildColumnFieldUpdate({
        fieldType: 'USER_SELECT',
        targetKey: 'u3',
        currentValue: [
          { code: 'u1', name: '一郎' },
          { code: 'u2', name: '二郎' },
        ],
      })
    ).toEqual({ value: [{ code: 'u3' }, { code: 'u2' }] });
  });

  test('現在値がない場合でも新規作成用の値を組み立てられる', () => {
    expect(buildColumnFieldUpdate({ fieldType: 'CHECK_BOX', targetKey: 'A' })).toEqual({
      value: ['A'],
    });
    expect(buildColumnFieldUpdate({ fieldType: 'USER_SELECT', targetKey: 'u1' })).toEqual({
      value: [{ code: 'u1' }],
    });
  });

  test('書き込めないフィールドタイプはnullを返す', () => {
    for (const type of ['STATUS', 'CALC', 'CREATOR', 'CATEGORY', 'STATUS_ASSIGNEE']) {
      expect(buildColumnFieldUpdate({ fieldType: type, targetKey: 'x' }), type).toBeNull();
    }
  });
});

describe('findStatusAction', () => {
  const actions = [
    { name: '開始する', from: '未着手', to: '進行中', filterCond: '', type: 'PRIMARY' },
    { name: '完了する', from: '進行中', to: '完了', filterCond: '', type: 'PRIMARY' },
  ] as unknown as kintoneAPI.AppStatusAction[];

  test('遷移に対応するアクション名を返す', () => {
    expect(findStatusAction(actions, '未着手', '進行中')).toBe('開始する');
  });

  test('定義されていない遷移はnullを返す', () => {
    expect(findStatusAction(actions, '未着手', '完了')).toBeNull();
    expect(findStatusAction(null, '未着手', '進行中')).toBeNull();
  });
});

describe('getStatusColumnOptions', () => {
  test('プロセス管理のステータスをindex順に返す', () => {
    const appStatus = {
      enable: true,
      revision: '1',
      actions: [],
      states: {
        完了: { name: '完了', index: '2', assignee: { type: 'ONE', entities: [] } },
        未着手: { name: '未着手', index: '0', assignee: { type: 'ONE', entities: [] } },
        進行中: { name: '進行中', index: '1', assignee: { type: 'ONE', entities: [] } },
      },
    } as unknown as kintoneAPI.AppStatus;

    expect(getStatusColumnOptions(appStatus).map((option) => option.key)).toEqual([
      '未着手',
      '進行中',
      '完了',
    ]);
  });

  test('プロセス管理が無効な場合は空配列を返す', () => {
    expect(
      getStatusColumnOptions({ enable: false, states: null, actions: null, revision: '1' })
    ).toEqual([]);
    expect(getStatusColumnOptions(null)).toEqual([]);
  });
});

describe('getColumnOptionFromValue（フィールドタイプ未取得時）', () => {
  test('文字列はそのまま扱う', () => {
    expect(getColumnOptionFromValue('進行中', '')).toEqual({ key: '進行中', label: '進行中' });
  });

  test('配列は先頭の値から推測する', () => {
    expect(getColumnOptionFromValue(['A', 'B'], '')).toEqual({ key: 'A', label: 'A' });
    expect(getColumnOptionFromValue([{ code: 'u1', name: '一郎' }], '')).toEqual({
      key: 'u1',
      label: '一郎',
    });
  });

  test('エンティティはcode/nameとして扱う', () => {
    expect(getColumnOptionFromValue({ code: 'u1', name: '一郎' }, '')).toEqual({
      key: 'u1',
      label: '一郎',
    });
  });

  test('空配列は空のカラムになる', () => {
    expect(getColumnOptionFromValue([], '')).toEqual({ key: '', label: '' });
  });
});

describe('buildColumnFieldInitialValue', () => {
  test('ユーザー選択は表示名も含めた値を返す（入力フォーム表示のため）', () => {
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'USER_SELECT',
        targetOption: { key: 'u1', label: '一郎' },
      })
    ).toEqual({ value: [{ code: 'u1', name: '一郎' }] });
  });

  test('表示名が空の場合はキーで代用する', () => {
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'GROUP_SELECT',
        targetOption: { key: 'g1', label: '' },
      })
    ).toEqual({ value: [{ code: 'g1', name: 'g1' }] });
  });

  test('未設定カラムでは空配列を返す', () => {
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'USER_SELECT',
        targetOption: { key: '', label: '' },
      })
    ).toEqual({ value: [] });
  });

  test('エンティティ以外は更新値と同じものを返す', () => {
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'DROP_DOWN',
        targetOption: { key: '完了', label: '完了' },
      })
    ).toEqual({ value: '完了' });
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'CHECK_BOX',
        targetOption: { key: 'A', label: 'A' },
      })
    ).toEqual({ value: ['A'] });
  });

  test('書き込めないフィールドタイプはnullを返す', () => {
    expect(
      buildColumnFieldInitialValue({
        fieldType: 'STATUS',
        targetOption: { key: '未着手', label: '未着手' },
      })
    ).toBeNull();
  });
});
