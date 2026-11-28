import type { kintoneAPI } from '@konomi-app/kintone-utilities';

/**
 * カンバンのカラム（列）1つ分を識別する情報。
 *
 * `key` はレコードの更新やドロップ先の判定に使う正規化済みの値で、
 * ユーザー選択系フィールドではログイン名（code）のような内部値になる。
 * `label` は画面に表示する文字列で、ユーザー選択系では表示名（name）になる。
 */
export interface ColumnOption {
  /** カラムの内部キー（レコード更新・ドロップ判定に使用） */
  key: string;
  /** カラムの表示ラベル */
  label: string;
}

/** 値が単一の文字列として格納されるフィールドタイプ */
const STRING_VALUE_FIELD_TYPES = new Set<string>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'NUMBER',
  'CALC',
  'LINK',
  'DATE',
  'TIME',
  'DATETIME',
  'DROP_DOWN',
  'RADIO_BUTTON',
  'STATUS',
]);

/** 値が文字列配列として格納されるフィールドタイプ */
const STRING_ARRAY_VALUE_FIELD_TYPES = new Set<string>(['CHECK_BOX', 'MULTI_SELECT', 'CATEGORY']);

/** 値が `{ code, name }` の配列として格納されるフィールドタイプ */
const ENTITY_ARRAY_VALUE_FIELD_TYPES = new Set<string>([
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'STATUS_ASSIGNEE',
]);

/** 値が単一の `{ code, name }` として格納されるフィールドタイプ */
const ENTITY_VALUE_FIELD_TYPES = new Set<string>(['CREATOR', 'MODIFIER']);

/** 選択肢をフィールドの設定情報（options）から取得できるフィールドタイプ */
const OPTION_FIELD_TYPES = new Set<string>([
  'DROP_DOWN',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
]);

/**
 * カンバンのカラム（列）／カラムグループに指定できるフィールドタイプ。
 *
 * 除外しているのは以下の理由による。
 * - `RECORD_NUMBER` / `CREATED_TIME` / `UPDATED_TIME`: レコードごとにほぼ一意で、カラムが実質レコード数だけ生成されてしまう
 * - `RICH_TEXT`: 値がHTML文字列でカラム名として扱えない
 * - `FILE` / `SUBTABLE` / `GROUP` / `REFERENCE_TABLE` / `SPACER` / `LABEL` / `HR`: 単一の値に落とし込めない
 */
export const COLUMN_FIELD_TYPES = [
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'NUMBER',
  'CALC',
  'LINK',
  'DROP_DOWN',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'DATE',
  'TIME',
  'DATETIME',
  'STATUS',
  'STATUS_ASSIGNEE',
  'CATEGORY',
  'CREATOR',
  'MODIFIER',
] as const;

const COLUMN_FIELD_TYPE_SET = new Set<string>(COLUMN_FIELD_TYPES);

/** `updateRecord` で書き込めるフィールドタイプ（＝カード移動でそのまま更新できる） */
const RECORD_WRITABLE_FIELD_TYPES = new Set<string>([
  'SINGLE_LINE_TEXT',
  'MULTI_LINE_TEXT',
  'NUMBER',
  'LINK',
  'DROP_DOWN',
  'RADIO_BUTTON',
  'CHECK_BOX',
  'MULTI_SELECT',
  'USER_SELECT',
  'ORGANIZATION_SELECT',
  'GROUP_SELECT',
  'DATE',
  'TIME',
  'DATETIME',
]);

/**
 * カラムの値を書き換える手段。
 * - `record`: 通常のレコード更新API
 * - `status`: プロセス管理のステータス更新API（アクション経由）
 * - `none`: 書き換え不可（読み取り専用カラム）
 */
export type ColumnUpdateStrategy = 'record' | 'status' | 'none';

/** フィールドタイプがカンバンのカラムに指定できるか */
export const isColumnFieldType = (fieldType: string): boolean =>
  COLUMN_FIELD_TYPE_SET.has(fieldType);

/** カラムに指定可能なフィールドのみを抽出する */
export const filterColumnFields = (
  fields: kintoneAPI.FieldProperty[]
): kintoneAPI.FieldProperty[] => fields.filter((field) => isColumnFieldType(field.type));

/** カラムの値をどの手段で更新できるかを返す */
export const getColumnUpdateStrategy = (fieldType: string): ColumnUpdateStrategy => {
  if (RECORD_WRITABLE_FIELD_TYPES.has(fieldType)) {
    return 'record';
  }
  if (fieldType === 'STATUS') {
    return 'status';
  }
  return 'none';
};

/** カード移動（ドラッグ＆ドロップ／メニュー操作）でカラムを変更できるフィールドタイプか */
export const isColumnFieldMovable = (fieldType: string): boolean =>
  getColumnUpdateStrategy(fieldType) !== 'none';

/**
 * 値が `{ code, name }` 形式のフィールドタイプか。
 *
 * これらは更新時に `code` しか送れず表示名が欠けるため、
 * 更新後はレコードを取得し直して表示名を復元する必要がある。
 */
export const isEntityColumnFieldType = (fieldType: string): boolean =>
  ENTITY_ARRAY_VALUE_FIELD_TYPES.has(fieldType) || ENTITY_VALUE_FIELD_TYPES.has(fieldType);

const toDisplayString = (value: unknown): string => {
  if (value === null || value === undefined) {
    return '';
  }
  return typeof value === 'string' ? value : String(value);
};

/** 複数行テキストなどの改行を1行に畳んでラベル化する */
const toSingleLineLabel = (value: string): string => value.replace(/\s+/g, ' ').trim();

interface Entity {
  code?: unknown;
  name?: unknown;
}

const isEntity = (value: unknown): value is Entity =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toEntityOption = (entity: unknown): ColumnOption => {
  if (!isEntity(entity)) {
    return { key: '', label: '' };
  }
  const key = toDisplayString(entity.code);
  const label = toDisplayString(entity.name) || key;
  return { key, label };
};

/**
 * レコードのフィールド値から、そのレコードが属するカラムを求める。
 *
 * 複数値を持つフィールド（チェックボックス・複数選択・ユーザー選択など）は
 * 先頭の値をカラムとして扱う。
 */
export const getColumnOptionFromValue = (value: unknown, fieldType: string): ColumnOption => {
  if (value === null || value === undefined) {
    return { key: '', label: '' };
  }

  if (STRING_VALUE_FIELD_TYPES.has(fieldType)) {
    const key = toDisplayString(value);
    return { key, label: fieldType === 'MULTI_LINE_TEXT' ? toSingleLineLabel(key) : key };
  }

  if (STRING_ARRAY_VALUE_FIELD_TYPES.has(fieldType)) {
    const first = Array.isArray(value) ? value[0] : undefined;
    const key = toDisplayString(first);
    return { key, label: key };
  }

  if (ENTITY_ARRAY_VALUE_FIELD_TYPES.has(fieldType)) {
    const first = Array.isArray(value) ? value[0] : undefined;
    return toEntityOption(first);
  }

  if (ENTITY_VALUE_FIELD_TYPES.has(fieldType)) {
    return toEntityOption(value);
  }

  // フィールドタイプが未取得の場合（フォーム情報の読み込み前など）は値の形から推測する
  if (Array.isArray(value)) {
    const first = value[0];
    return isEntity(first) ? toEntityOption(first) : getColumnOptionFromValue(first, fieldType);
  }
  if (isEntity(value)) {
    return toEntityOption(value);
  }

  const key = toDisplayString(value);
  return { key, label: key };
};

/** レコードから指定フィールドのカラム情報を取り出す */
export const getColumnOptionFromRecord = (
  record: kintoneAPI.RecordData,
  fieldCode: string,
  fieldType: string
): ColumnOption => {
  if (!fieldCode) {
    return { key: '', label: '' };
  }
  const field = record[fieldCode] as { value: unknown } | undefined;
  return getColumnOptionFromValue(field?.value, fieldType);
};

interface FieldPropertyOption {
  label: string;
  index: string;
}

/**
 * フィールドの設定情報からカラムの選択肢を取得する。
 * 選択肢を持たないフィールドタイプの場合は `null` を返す（レコード走査での抽出が必要）。
 */
export const getColumnOptionsFromFieldProperty = (
  field: kintoneAPI.FieldProperty | undefined
): ColumnOption[] | null => {
  if (!field || !OPTION_FIELD_TYPES.has(field.type)) {
    return null;
  }
  const options = (field as unknown as { options?: Record<string, FieldPropertyOption> }).options;
  if (!options) {
    return null;
  }
  return Object.values(options)
    .sort((a, b) => Number(a.index) - Number(b.index))
    .map(({ label }) => ({ key: label, label }));
};

/** 数値として比較できる文字列同士かどうか */
const isNumericPair = (a: string, b: string): boolean =>
  a !== '' && b !== '' && !Number.isNaN(Number(a)) && !Number.isNaN(Number(b));

/** レコード走査で得たカラムを安定した順序に整列する */
export const sortColumnOptions = (options: ColumnOption[]): ColumnOption[] =>
  options.toSorted((a, b) => {
    if (isNumericPair(a.key, b.key)) {
      return Number(a.key) - Number(b.key);
    }
    return a.label.localeCompare(b.label, undefined, { numeric: true });
  });

/**
 * レコード群を走査してカラムの選択肢を抽出する。
 * 選択肢を設定情報から取得できないフィールドタイプ（テキスト・日付・ユーザー選択など）で使用する。
 */
export const getColumnOptionsFromRecords = (
  records: kintoneAPI.RecordData[],
  fieldCode: string,
  fieldType: string
): ColumnOption[] => {
  if (!fieldCode) {
    return [];
  }
  const found = new Map<string, ColumnOption>();
  for (const record of records) {
    const option = getColumnOptionFromRecord(record, fieldCode, fieldType);
    if (option.key && !found.has(option.key)) {
      found.set(option.key, option);
    }
  }
  return sortColumnOptions([...found.values()]);
};

const buildStringArrayUpdate = (
  currentValue: unknown,
  currentKey: string,
  targetKey: string
): string[] => {
  const current = Array.isArray(currentValue) ? currentValue.map(toDisplayString) : [];
  const rest = current.filter(
    (value) => value !== currentKey && value !== targetKey && value !== ''
  );
  return targetKey ? [targetKey, ...rest] : rest;
};

const buildEntityArrayUpdate = (
  currentValue: unknown,
  currentKey: string,
  targetKey: string
): { code: string }[] => {
  const current = Array.isArray(currentValue) ? currentValue : [];
  const rest = current
    .map((entity) => toEntityOption(entity).key)
    .filter((code) => code !== '' && code !== currentKey && code !== targetKey)
    .map((code) => ({ code }));
  return targetKey ? [{ code: targetKey }, ...rest] : rest;
};

/**
 * カード移動時に `updateRecord` へ渡すフィールド値を構築する。
 *
 * 複数値フィールドでは、現在のカラムに対応する値のみを差し替え、
 * それ以外に選択されている値は保持する（意図しない値の消失を避けるため）。
 *
 * `updateRecord` で書き込めないフィールドタイプの場合は `null` を返す。
 */
export const buildColumnFieldUpdate = (params: {
  fieldType: string;
  targetKey: string;
  currentValue?: unknown;
}): { value: unknown } | null => {
  const { fieldType, targetKey, currentValue } = params;

  if (getColumnUpdateStrategy(fieldType) !== 'record') {
    return null;
  }

  const currentKey = getColumnOptionFromValue(currentValue, fieldType).key;

  if (STRING_ARRAY_VALUE_FIELD_TYPES.has(fieldType)) {
    return { value: buildStringArrayUpdate(currentValue, currentKey, targetKey) };
  }

  if (ENTITY_ARRAY_VALUE_FIELD_TYPES.has(fieldType)) {
    return { value: buildEntityArrayUpdate(currentValue, currentKey, targetKey) };
  }

  return { value: targetKey };
};

/**
 * レコード新規作成フォームへ初期値として渡す値を構築する。
 *
 * `buildColumnFieldUpdate` と異なり、ユーザー／組織／グループ選択では表示名も含める。
 * kintoneの入力フォームは `code` だけでは選択内容を表示できないため。
 */
export const buildColumnFieldInitialValue = (params: {
  fieldType: string;
  targetOption: ColumnOption;
}): { value: unknown } | null => {
  const { fieldType, targetOption } = params;

  const update = buildColumnFieldUpdate({ fieldType, targetKey: targetOption.key });
  if (!update || !ENTITY_ARRAY_VALUE_FIELD_TYPES.has(fieldType)) {
    return update;
  }

  return targetOption.key
    ? { value: [{ code: targetOption.key, name: targetOption.label || targetOption.key }] }
    : { value: [] };
};

/**
 * プロセス管理のステータス遷移に対応するアクション名を探す。
 * 該当するアクションが存在しない場合は `null`（＝その遷移は許可されていない）。
 */
export const findStatusAction = (
  actions: kintoneAPI.AppStatusAction[] | null | undefined,
  fromStatus: string,
  toStatus: string
): string | null => {
  if (!actions) {
    return null;
  }
  const matched = actions.find((action) => action.from === fromStatus && action.to === toStatus);
  return matched?.name ?? null;
};

/** プロセス管理の設定からカラムの選択肢（ステータス一覧）を構築する */
export const getStatusColumnOptions = (
  appStatus: kintoneAPI.AppStatus | null | undefined
): ColumnOption[] => {
  if (!appStatus?.enable || !appStatus.states) {
    return [];
  }
  return Object.values(appStatus.states)
    .sort((a, b) => Number(a.index) - Number(b.index))
    .map(({ name }) => ({ key: name, label: name }));
};
