import { useMemo } from 'react';
import { Combobox, type ComboboxBaseProps, MultiCombobox } from '../combobox';
import {
  type AppComboboxOptionParams,
  EN_COMBOBOX_LABELS,
  type FieldComboboxOptionParams,
  type KintoneAppLike,
  type KintoneFieldLike,
  normalizeKintoneFields,
  toAppComboboxOptions,
  toFieldComboboxOptions,
} from './kintone-select-core';

type OmittedComboboxProps = 'options' | 'onChange' | 'value';

export interface AppComboboxProps<TApp extends KintoneAppLike = KintoneAppLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    AppComboboxOptionParams<TApp> {
  /** 選択候補の kintone アプリ一覧 */
  apps: readonly TApp[];
  /** 選択中のアプリ ID */
  value: string;
  /** 選択変更時のコールバック（第 2 引数に対象アプリオブジェクトを返す） */
  onChange: (appId: string, app: TApp | null) => void;
}

/**
 * kintone アプリ用のリッチな 2 段表示（アプリ ID・コード・スペース ID ／ アプリ名）＋検索付きドロップダウン。
 */
export function AppCombobox<TApp extends KintoneAppLike = KintoneAppLike>({
  apps,
  value,
  onChange,
  lang,
  formatMeta,
  groupBySpace,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  ...rest
}: AppComboboxProps<TApp>) {
  const appMap = useMemo(() => new Map(apps.map((app) => [app.appId, app])), [apps]);
  const options = useMemo(
    () => toAppComboboxOptions(apps, { lang, formatMeta, groupBySpace, showIcon }),
    [apps, lang, formatMeta, groupBySpace, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search by app name or ID...' : 'アプリ名・ID・コードで検索...';
  const mergedLabels = lang === 'en' ? { ...EN_COMBOBOX_LABELS, ...labels } : labels;

  return (
    <Combobox
      {...rest}
      value={value}
      options={options}
      width={width}
      clearable={clearable}
      placeholder={placeholder ?? defaultPlaceholder}
      labels={mergedLabels}
      onChange={(nextAppId) => onChange(nextAppId, appMap.get(nextAppId) ?? null)}
    />
  );
}

export interface FieldComboboxProps<TField extends KintoneFieldLike = KintoneFieldLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    FieldComboboxOptionParams<TField> {
  /** 選択候補の kintone フィールド一覧（配列または `getFormFields` の `properties` オブジェクト） */
  fields: readonly TField[] | Record<string, TField>;
  /** 選択中のフィールドコード */
  value: string;
  /** 選択変更時のコールバック（第 2 引数に対象フィールドオブジェクトを返す） */
  onChange: (fieldCode: string, field: TField | null) => void;
}

/**
 * kintone フィールド用のリッチな 2 段表示（フィールドコード・型・アイコン ／ フィールド名）＋検索付きドロップダウン。
 */
export function FieldCombobox<TField extends KintoneFieldLike = KintoneFieldLike>({
  fields,
  value,
  onChange,
  lang,
  filterTypes,
  excludeTypes,
  groupBy,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  ...rest
}: FieldComboboxProps<TField>) {
  const filterTypesKey = filterTypes ? filterTypes.join('\0') : null;
  const excludeTypesKey = excludeTypes ? excludeTypes.join('\0') : null;
  const stableFilterTypes = useMemo(
    () => (filterTypesKey === null ? undefined : filterTypesKey.split('\0')),
    [filterTypesKey]
  );
  const stableExcludeTypes = useMemo(
    () => (excludeTypesKey === null ? undefined : excludeTypesKey.split('\0')),
    [excludeTypesKey]
  );

  const fieldMap = useMemo(
    () => new Map(normalizeKintoneFields(fields).map((field) => [field.code, field])),
    [fields]
  );

  const options = useMemo(
    () =>
      toFieldComboboxOptions(fields, {
        lang,
        filterTypes: stableFilterTypes,
        excludeTypes: stableExcludeTypes,
        groupBy,
        formatMeta,
        showIcon,
      }),
    [fields, lang, stableFilterTypes, stableExcludeTypes, groupBy, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search by field name or code...' : 'フィールド名・コードで検索...';
  const mergedLabels = lang === 'en' ? { ...EN_COMBOBOX_LABELS, ...labels } : labels;

  return (
    <Combobox
      {...rest}
      value={value}
      options={options}
      width={width}
      clearable={clearable}
      placeholder={placeholder ?? defaultPlaceholder}
      labels={mergedLabels}
      onChange={(nextCode) => onChange(nextCode, fieldMap.get(nextCode) ?? null)}
    />
  );
}

export interface MultiFieldComboboxProps<TField extends KintoneFieldLike = KintoneFieldLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    FieldComboboxOptionParams<TField> {
  /** 選択候補の kintone フィールド一覧（配列または `getFormFields` の `properties` オブジェクト） */
  fields: readonly TField[] | Record<string, TField>;
  /** 選択中のフィールドコード配列 */
  values: readonly string[];
  /** 選択変更時のコールバック（第 2 引数に選択中フィールドオブジェクト配列を返す） */
  onChange: (fieldCodes: string[], selectedFields: TField[]) => void;
  /** 選択時にドロップダウンを開いたままにするか（既定: true） */
  disableCloseOnSelect?: boolean;
}

/**
 * 複数の kintone フィールドをチップ表示＋リッチ 2 段検索ドロップダウンで選択するコンポーネント。
 */
export function MultiFieldCombobox<TField extends KintoneFieldLike = KintoneFieldLike>({
  fields,
  values,
  onChange,
  lang,
  filterTypes,
  excludeTypes,
  groupBy,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  disableCloseOnSelect = true,
  ...rest
}: MultiFieldComboboxProps<TField>) {
  const filterTypesKey = filterTypes ? filterTypes.join('\0') : null;
  const excludeTypesKey = excludeTypes ? excludeTypes.join('\0') : null;
  const stableFilterTypes = useMemo(
    () => (filterTypesKey === null ? undefined : filterTypesKey.split('\0')),
    [filterTypesKey]
  );
  const stableExcludeTypes = useMemo(
    () => (excludeTypesKey === null ? undefined : excludeTypesKey.split('\0')),
    [excludeTypesKey]
  );

  const fieldMap = useMemo(
    () => new Map(normalizeKintoneFields(fields).map((field) => [field.code, field])),
    [fields]
  );

  const options = useMemo(
    () =>
      toFieldComboboxOptions(fields, {
        lang,
        filterTypes: stableFilterTypes,
        excludeTypes: stableExcludeTypes,
        groupBy,
        formatMeta,
        showIcon,
      }),
    [fields, lang, stableFilterTypes, stableExcludeTypes, groupBy, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select fields...' : 'フィールド名・コードで検索して追加...';
  const mergedLabels = lang === 'en' ? { ...EN_COMBOBOX_LABELS, ...labels } : labels;

  return (
    <MultiCombobox
      {...rest}
      values={values}
      options={options}
      width={width}
      clearable={clearable}
      disableCloseOnSelect={disableCloseOnSelect}
      placeholder={placeholder ?? defaultPlaceholder}
      labels={mergedLabels}
      onChange={(nextCodes) => {
        const selected = nextCodes
          .map((code) => fieldMap.get(code))
          .filter((item): item is TField => item !== undefined);
        onChange(nextCodes, selected);
      }}
    />
  );
}
