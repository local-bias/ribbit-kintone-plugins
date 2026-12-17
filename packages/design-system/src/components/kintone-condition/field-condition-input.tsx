import { getSortedOptions } from '@repo/utils';
import { useMemo } from 'react';
import { Combobox, type ComboboxOption, MultiCombobox } from '../combobox';
import {
  EN_COMBOBOX_LABELS,
  getKintoneFieldTypeIcon,
  getKintoneFieldTypeLabel,
} from '../kintone-select/kintone-select-core';
import { SelectField } from '../select-field';
import { type FieldSize, TextField } from '../text-field';
import {
  type ConditionTranslationKey,
  createConditionTranslator,
  resolveConditionLanguage,
} from './i18n';
import {
  type ConditionType,
  changeConditionType,
  type DatePreset,
  type DateRelativeUnit,
  type DateValueCondition,
  type DateValueType,
  type FieldConditionValue,
  isDateValueCondition,
  isGeneralValueCondition,
  isSelectValueCondition,
  type KintoneConditionFieldLike,
  type KintoneEntityOption,
  type SelectValueCondition,
} from './types';

export interface FieldConditionInputProps {
  /** 評価対象として選択できるフィールド一覧。`SUBTABLE` 型は内部フィールドへ自動展開されグループ表示される */
  fields: readonly KintoneConditionFieldLike[];
  /** 現在の条件値 */
  value: FieldConditionValue;
  /** 条件変更時のコールバック */
  onChange: (value: FieldConditionValue) => void;
  /** 表示言語コード（例: 'ja', 'en', 'zh-TW'）。省略時は 'ja' */
  lang?: string;
  /** 入力コントロールのサイズ（既定: 'sm'） */
  size?: FieldSize;
  /** 評価対象フィールドのラベル上書き */
  fieldLabel?: string;
  /** 条件タイプのラベル上書き */
  conditionLabel?: string;
  /** 比較値のラベル上書き */
  conditionValueLabel?: string;
  /** 選択肢のラベル上書き */
  selectValuesLabel?: string;
  /** ユーザー一覧（指定時のみ USER_SELECT / CREATOR / MODIFIER が候補に出る） */
  users?: readonly KintoneEntityOption[];
  /** 組織一覧（指定時のみ ORGANIZATION_SELECT が候補に出る） */
  organizations?: readonly KintoneEntityOption[];
  /** グループ一覧（指定時のみ GROUP_SELECT が候補に出る） */
  groups?: readonly KintoneEntityOption[];
  disabled?: boolean;
}

type FlatField = {
  code: string;
  label: string;
  type: string;
  options?: Record<string, { label: string; index: string }>;
  subtableCode?: string;
  group?: string;
};

type FieldCategory =
  | 'general'
  | 'text'
  | 'multilineText'
  | 'richText'
  | 'number'
  | 'recordNumber'
  | 'date'
  | 'time'
  | 'select'
  | 'status'
  | 'user'
  | 'organization'
  | 'group';

const TEXT_FIELD_TYPES = new Set(['SINGLE_LINE_TEXT', 'LINK']);
const MULTI_LINE_TEXT_FIELD_TYPES = new Set(['MULTI_LINE_TEXT', 'FILE']);
const RICH_TEXT_FIELD_TYPES = new Set(['RICH_TEXT']);
const NUMBER_FIELD_TYPES = new Set(['NUMBER', 'CALC']);
const RECORD_NUMBER_FIELD_TYPES = new Set(['RECORD_NUMBER']);
const DATE_FIELD_TYPES = new Set(['DATE', 'DATETIME', 'CREATED_TIME', 'UPDATED_TIME']);
const TIME_FIELD_TYPES = new Set(['TIME']);
const SELECT_FIELD_TYPES = new Set(['CHECK_BOX', 'RADIO_BUTTON', 'MULTI_SELECT', 'DROP_DOWN']);
const STATUS_FIELD_TYPES = new Set(['STATUS']);
const USER_FIELD_TYPES = new Set(['USER_SELECT', 'CREATOR', 'MODIFIER']);
const ORGANIZATION_FIELD_TYPES = new Set(['ORGANIZATION_SELECT']);
const GROUP_FIELD_TYPES = new Set(['GROUP_SELECT']);
const UNSUPPORTED_FIELD_TYPES = new Set([
  'CATEGORY',
  'SUBTABLE',
  'RELATED_RECORDS',
  'GROUP',
  'REFERENCE_TABLE',
]);

type ConditionItem = { value: ConditionType; key: ConditionTranslationKey };

const GENERAL_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'empty', key: 'condition.empty' },
  { value: 'full', key: 'condition.full' },
  { value: 'equal', key: 'condition.equal' },
  { value: 'notEqual', key: 'condition.notEqual' },
  { value: 'greaterOrEqual', key: 'condition.greaterOrEqual' },
  { value: 'greater', key: 'condition.greater' },
  { value: 'lessOrEqual', key: 'condition.lessOrEqual' },
  { value: 'less', key: 'condition.less' },
  { value: 'includes', key: 'condition.includes' },
  { value: 'notIncludes', key: 'condition.notIncludes' },
];

const TEXT_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'equal', key: 'condition.equal' },
  { value: 'notEqual', key: 'condition.notEqual' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
  { value: 'includes', key: 'condition.includes' },
  { value: 'notIncludes', key: 'condition.notIncludes' },
];

const MULTI_LINE_TEXT_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'empty', key: 'condition.empty' },
  { value: 'full', key: 'condition.full' },
  { value: 'includes', key: 'condition.includes' },
  { value: 'notIncludes', key: 'condition.notIncludes' },
];

const RICH_TEXT_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'includes', key: 'condition.includes' },
  { value: 'notIncludes', key: 'condition.notIncludes' },
];

const NUMBER_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'equal', key: 'condition.equal' },
  { value: 'notEqual', key: 'condition.notEqual' },
  { value: 'greaterOrEqual', key: 'condition.greaterOrEqual' },
  { value: 'lessOrEqual', key: 'condition.lessOrEqual' },
  { value: 'greater', key: 'condition.greater' },
  { value: 'less', key: 'condition.less' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
];

const RECORD_NUMBER_CONDITION_ITEMS = NUMBER_CONDITION_ITEMS;

const DATE_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'empty', key: 'condition.empty' },
  { value: 'full', key: 'condition.full' },
  { value: 'dateEqual', key: 'condition.dateEqual' },
  { value: 'dateNotEqual', key: 'condition.dateNotEqual' },
  { value: 'dateBefore', key: 'condition.dateBefore' },
  { value: 'dateBeforeOrEqual', key: 'condition.dateBeforeOrEqual' },
  { value: 'dateAfter', key: 'condition.dateAfter' },
  { value: 'dateAfterOrEqual', key: 'condition.dateAfterOrEqual' },
];

const TIME_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'equal', key: 'condition.equal' },
  { value: 'notEqual', key: 'condition.notEqual' },
  { value: 'greaterOrEqual', key: 'condition.greaterOrEqual' },
  { value: 'lessOrEqual', key: 'condition.lessOrEqual' },
  { value: 'greater', key: 'condition.greater' },
  { value: 'less', key: 'condition.less' },
];

const SELECT_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'empty', key: 'condition.empty' },
  { value: 'full', key: 'condition.full' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
];

const STATUS_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'equal', key: 'condition.equal' },
  { value: 'notEqual', key: 'condition.notEqual' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
];

const SUBTABLE_TEXT_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
  { value: 'includes', key: 'condition.includes' },
  { value: 'notIncludes', key: 'condition.notIncludes' },
];

const SUBTABLE_NUMBER_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'greaterOrEqual', key: 'condition.greaterOrEqual' },
  { value: 'lessOrEqual', key: 'condition.lessOrEqual' },
  { value: 'greater', key: 'condition.greater' },
  { value: 'less', key: 'condition.less' },
  { value: 'selectIncludes', key: 'condition.selectIncludes' },
  { value: 'selectNotIncludes', key: 'condition.selectNotIncludes' },
];

const SUBTABLE_DATE_CONDITION_ITEMS: readonly ConditionItem[] = [
  { value: 'always', key: 'condition.always' },
  { value: 'empty', key: 'condition.empty' },
  { value: 'full', key: 'condition.full' },
  { value: 'dateBefore', key: 'condition.dateBefore' },
  { value: 'dateBeforeOrEqual', key: 'condition.dateBeforeOrEqual' },
  { value: 'dateAfter', key: 'condition.dateAfter' },
  { value: 'dateAfterOrEqual', key: 'condition.dateAfterOrEqual' },
];

const SUBTABLE_TIME_CONDITION_ITEMS = SUBTABLE_NUMBER_CONDITION_ITEMS;

const DATE_VALUE_TYPE_ITEMS: readonly { value: DateValueType; key: ConditionTranslationKey }[] = [
  { value: 'fixed', key: 'dateValueType.fixed' },
  { value: 'relative', key: 'dateValueType.relative' },
  { value: 'preset', key: 'dateValueType.preset' },
];

const DATE_RELATIVE_UNIT_ITEMS: readonly {
  value: DateRelativeUnit;
  key: ConditionTranslationKey;
}[] = [
  { value: 'day', key: 'dateRelativeUnit.day' },
  { value: 'month', key: 'dateRelativeUnit.month' },
  { value: 'year', key: 'dateRelativeUnit.year' },
];

const DATE_PRESET_ITEMS: readonly { value: DatePreset; key: ConditionTranslationKey }[] = [
  { value: 'today', key: 'datePreset.today' },
  { value: 'yesterday', key: 'datePreset.yesterday' },
  { value: 'tomorrow', key: 'datePreset.tomorrow' },
  { value: 'lastWeek', key: 'datePreset.lastWeek' },
  { value: 'thisWeek', key: 'datePreset.thisWeek' },
  { value: 'nextWeek', key: 'datePreset.nextWeek' },
  { value: 'lastMonth', key: 'datePreset.lastMonth' },
  { value: 'thisMonth', key: 'datePreset.thisMonth' },
  { value: 'nextMonth', key: 'datePreset.nextMonth' },
  { value: 'lastYear', key: 'datePreset.lastYear' },
  { value: 'thisYear', key: 'datePreset.thisYear' },
  { value: 'nextYear', key: 'datePreset.nextYear' },
];

function getFieldCategory(fieldType: string | undefined): FieldCategory {
  if (!fieldType) return 'general';
  if (TEXT_FIELD_TYPES.has(fieldType)) return 'text';
  if (MULTI_LINE_TEXT_FIELD_TYPES.has(fieldType)) return 'multilineText';
  if (RICH_TEXT_FIELD_TYPES.has(fieldType)) return 'richText';
  if (NUMBER_FIELD_TYPES.has(fieldType)) return 'number';
  if (RECORD_NUMBER_FIELD_TYPES.has(fieldType)) return 'recordNumber';
  if (DATE_FIELD_TYPES.has(fieldType)) return 'date';
  if (TIME_FIELD_TYPES.has(fieldType)) return 'time';
  if (SELECT_FIELD_TYPES.has(fieldType)) return 'select';
  if (STATUS_FIELD_TYPES.has(fieldType)) return 'status';
  if (USER_FIELD_TYPES.has(fieldType)) return 'user';
  if (ORGANIZATION_FIELD_TYPES.has(fieldType)) return 'organization';
  if (GROUP_FIELD_TYPES.has(fieldType)) return 'group';
  return 'general';
}

function flattenFields(
  fields: readonly KintoneConditionFieldLike[],
  params: {
    users?: readonly KintoneEntityOption[];
    organizations?: readonly KintoneEntityOption[];
    groups?: readonly KintoneEntityOption[];
  }
): FlatField[] {
  const result: FlatField[] = [];

  const isAllowed = (type: string): boolean => {
    if (UNSUPPORTED_FIELD_TYPES.has(type)) return false;
    if (USER_FIELD_TYPES.has(type) && params.users == null) return false;
    if (ORGANIZATION_FIELD_TYPES.has(type) && params.organizations == null) return false;
    if (GROUP_FIELD_TYPES.has(type) && params.groups == null) return false;
    return true;
  };

  for (const field of fields) {
    if (field.type === 'SUBTABLE' && field.fields) {
      const subtableLabel = field.label && field.label.trim() !== '' ? field.label : field.code;
      for (const inner of Object.values(field.fields)) {
        if (!isAllowed(inner.type)) continue;
        result.push({
          code: inner.code,
          label: inner.label && inner.label.trim() !== '' ? inner.label : inner.code,
          type: inner.type,
          options: inner.options,
          subtableCode: field.code,
          group: subtableLabel,
        });
      }
      continue;
    }

    if (!isAllowed(field.type)) continue;
    result.push({
      code: field.code,
      label: field.label && field.label.trim() !== '' ? field.label : field.code,
      type: field.type,
      options: field.options,
    });
  }

  return result;
}

/**
 * kintone フィールド・条件演算子・比較値（文字列／日付／複数選択）を一体的に編集する汎用コンポーネント。
 *
 * - フィールド選択には 2 段表示＋型アイコン＋サブテーブルグループ見出し付きの `Combobox` を使用する。
 * - Shadow Root 内の Top Layer で動作するため、カード内・モーダル内でもドロップダウンが見切れない。
 */
export function FieldConditionInput({
  fields,
  value,
  onChange,
  lang,
  size = 'sm',
  fieldLabel,
  conditionLabel,
  conditionValueLabel,
  selectValuesLabel,
  users,
  organizations,
  groups,
  disabled = false,
}: FieldConditionInputProps) {
  const resolvedLang = resolveConditionLanguage(lang);
  const t = useMemo(() => createConditionTranslator(resolvedLang), [resolvedLang]);
  const fieldLang = resolvedLang === 'ja' ? 'ja' : 'en';
  const comboboxLabels = fieldLang === 'en' ? EN_COMBOBOX_LABELS : undefined;

  const flatFields = useMemo(
    () => flattenFields(fields, { users, organizations, groups }),
    [fields, users, organizations, groups]
  );

  const selectedField = useMemo(
    () =>
      flatFields.find(
        (f) =>
          f.code === value.fieldCode &&
          (value.subtableCode ? f.subtableCode === value.subtableCode : true)
      ) ?? flatFields.find((f) => f.code === value.fieldCode),
    [flatFields, value.fieldCode, value.subtableCode]
  );

  const fieldCategory = getFieldCategory(selectedField?.type);
  const isSubtable = Boolean(selectedField?.subtableCode);

  const fieldOptions = useMemo<ComboboxOption[]>(() => {
    const codePrefix = fieldLang === 'en' ? 'Code: ' : 'コード: ';
    return flatFields.map((field) => {
      const typeLabel = getKintoneFieldTypeLabel(field.type, fieldLang);
      return {
        value: field.code,
        label: field.label,
        meta: `${codePrefix}${field.code} · ${typeLabel}`,
        group: field.group,
        icon: getKintoneFieldTypeIcon(field.type, 16),
        keywords: [field.code, field.type, typeLabel, field.group ?? ''],
      };
    });
  }, [flatFields, fieldLang]);

  const conditionOptions = useMemo(() => {
    let items: readonly ConditionItem[];
    if (isSubtable) {
      switch (fieldCategory) {
        case 'text':
          items = SUBTABLE_TEXT_CONDITION_ITEMS;
          break;
        case 'number':
          items = SUBTABLE_NUMBER_CONDITION_ITEMS;
          break;
        case 'date':
          items = SUBTABLE_DATE_CONDITION_ITEMS;
          break;
        case 'time':
          items = SUBTABLE_TIME_CONDITION_ITEMS;
          break;
        default:
          items = getTopLevelConditionItems(fieldCategory);
          break;
      }
    } else {
      items = getTopLevelConditionItems(fieldCategory);
    }
    const options = items.map((item) => ({ value: item.value, label: t(item.key) }));
    if (!items.some((item) => item.value === value.conditionType)) {
      const fallbackKey = `condition.${value.conditionType}` as ConditionTranslationKey;
      options.push({ value: value.conditionType, label: t(fallbackKey) });
    }
    return options;
  }, [fieldCategory, isSubtable, t, value.conditionType]);

  const selectValueOptions = useMemo<ComboboxOption[]>(() => {
    switch (fieldCategory) {
      case 'user':
        return (users ?? []).map((u) => ({ value: u.code, label: u.name, meta: u.code }));
      case 'organization':
        return (organizations ?? []).map((o) => ({ value: o.code, label: o.name, meta: o.code }));
      case 'group':
        return (groups ?? []).map((g) => ({ value: g.code, label: g.name, meta: g.code }));
      case 'select': {
        if (!selectedField?.options) return [];
        return getSortedOptions(selectedField.options).map((opt) => ({
          value: opt.label,
          label: opt.label,
        }));
      }
      default:
        return [];
    }
  }, [fieldCategory, selectedField, users, organizations, groups]);

  const handleFieldCodeChange = (nextCode: string) => {
    const prevField = selectedField;
    const nextField = flatFields.find((f) => f.code === nextCode);
    const prevCategory = getFieldCategory(prevField?.type);
    const nextCategory = getFieldCategory(nextField?.type);
    const prevIsSubtable = Boolean(prevField?.subtableCode);
    const nextIsSubtable = Boolean(nextField?.subtableCode);
    const subtableCode = nextField?.subtableCode;

    if (prevCategory !== nextCategory || prevIsSubtable !== nextIsSubtable) {
      onChange({ fieldCode: nextCode, subtableCode, conditionType: 'always' });
    } else {
      onChange({ ...value, fieldCode: nextCode, subtableCode } as FieldConditionValue);
    }
  };

  const isSelectFreeSolo = !(
    ['select', 'user', 'organization', 'group'] as FieldCategory[]
  ).includes(fieldCategory);

  return (
    <div className='flex flex-wrap items-start gap-2.5'>
      <Combobox
        label={fieldLabel ?? t('field.label')}
        placeholder={t('field.placeholder')}
        value={value.fieldCode}
        options={fieldOptions}
        width='md'
        size={size}
        disabled={disabled}
        labels={comboboxLabels}
        onChange={(code) => handleFieldCodeChange(code)}
      />

      <SelectField
        label={conditionLabel ?? t('condition.label')}
        value={value.conditionType}
        options={conditionOptions}
        width='md'
        size={size}
        disabled={disabled}
        onChange={(event) =>
          onChange(changeConditionType(value, event.currentTarget.value as ConditionType))
        }
      />

      {isGeneralValueCondition(value) && (
        <TextField
          label={conditionValueLabel ?? t('conditionValue.label')}
          value={value.conditionValue}
          width='sm'
          size={size}
          disabled={disabled}
          tabularNums={
            fieldCategory === 'number' ||
            fieldCategory === 'recordNumber' ||
            fieldCategory === 'time'
          }
          placeholder={fieldCategory === 'time' ? 'HH:mm' : undefined}
          onChange={(event) => onChange({ ...value, conditionValue: event.currentTarget.value })}
        />
      )}

      {isDateValueCondition(value) && (
        <DateValueInputs
          value={value as { fieldCode: string; subtableCode?: string } & DateValueCondition}
          size={size}
          disabled={disabled}
          t={t}
          onChange={onChange}
        />
      )}

      {isSelectValueCondition(value) && (
        <SelectValueInputs
          value={value as { fieldCode: string; subtableCode?: string } & SelectValueCondition}
          options={selectValueOptions}
          label={selectValuesLabel ?? t('selectValues.label')}
          placeholder={
            isSelectFreeSolo ? t('selectValues.freeSoloPlaceholder') : t('selectValues.placeholder')
          }
          size={size}
          disabled={disabled}
          freeSolo={isSelectFreeSolo}
          labels={comboboxLabels}
          onChange={onChange}
        />
      )}
    </div>
  );
}

function getTopLevelConditionItems(fieldCategory: FieldCategory): readonly ConditionItem[] {
  switch (fieldCategory) {
    case 'text':
      return TEXT_CONDITION_ITEMS;
    case 'multilineText':
      return MULTI_LINE_TEXT_CONDITION_ITEMS;
    case 'richText':
      return RICH_TEXT_CONDITION_ITEMS;
    case 'number':
      return NUMBER_CONDITION_ITEMS;
    case 'recordNumber':
      return RECORD_NUMBER_CONDITION_ITEMS;
    case 'date':
      return DATE_CONDITION_ITEMS;
    case 'time':
      return TIME_CONDITION_ITEMS;
    case 'select':
    case 'user':
    case 'organization':
    case 'group':
      return SELECT_CONDITION_ITEMS;
    case 'status':
      return STATUS_CONDITION_ITEMS;
    default:
      return GENERAL_CONDITION_ITEMS;
  }
}

function DateValueInputs({
  value,
  size,
  disabled,
  t,
  onChange,
}: {
  value: { fieldCode: string; subtableCode?: string } & DateValueCondition;
  size: FieldSize;
  disabled: boolean;
  t: (key: ConditionTranslationKey) => string;
  onChange: (next: FieldConditionValue) => void;
}) {
  const dateTypeOptions = useMemo(
    () => DATE_VALUE_TYPE_ITEMS.map((item) => ({ value: item.value, label: t(item.key) })),
    [t]
  );
  const relativeUnitOptions = useMemo(
    () => DATE_RELATIVE_UNIT_ITEMS.map((item) => ({ value: item.value, label: t(item.key) })),
    [t]
  );
  const presetOptions = useMemo(
    () => DATE_PRESET_ITEMS.map((item) => ({ value: item.value, label: t(item.key) })),
    [t]
  );

  return (
    <>
      <SelectField
        label={t('dateValueType.label')}
        value={value.dateValueType}
        options={dateTypeOptions}
        width='sm'
        size={size}
        disabled={disabled}
        onChange={(event) =>
          onChange({ ...value, dateValueType: event.currentTarget.value as DateValueType })
        }
      />

      {value.dateValueType === 'fixed' && (
        <TextField
          type='date'
          label={t('dateValue.label')}
          value={value.dateValue}
          width='sm'
          size={size}
          disabled={disabled}
          tabularNums
          onChange={(event) => onChange({ ...value, dateValue: event.currentTarget.value })}
        />
      )}

      {value.dateValueType === 'relative' && (
        <>
          <TextField
            type='number'
            label={t('dateRelativeValue.label')}
            value={value.dateRelativeValue}
            width='xs'
            size={size}
            disabled={disabled}
            tabularNums
            onChange={(event) =>
              onChange({ ...value, dateRelativeValue: event.currentTarget.value })
            }
          />
          <SelectField
            label={t('dateRelativeUnit.label')}
            value={value.dateRelativeUnit}
            options={relativeUnitOptions}
            width='xs'
            size={size}
            disabled={disabled}
            onChange={(event) =>
              onChange({
                ...value,
                dateRelativeUnit: event.currentTarget.value as DateRelativeUnit,
              })
            }
          />
        </>
      )}

      {value.dateValueType === 'preset' && (
        <SelectField
          label={t('datePreset.label')}
          value={value.datePreset}
          options={presetOptions}
          width='sm'
          size={size}
          disabled={disabled}
          onChange={(event) =>
            onChange({ ...value, datePreset: event.currentTarget.value as DatePreset })
          }
        />
      )}
    </>
  );
}

function SelectValueInputs({
  value,
  options,
  label,
  placeholder,
  size,
  disabled,
  freeSolo,
  labels,
  onChange,
}: {
  value: { fieldCode: string; subtableCode?: string } & SelectValueCondition;
  options: readonly ComboboxOption[];
  label: string;
  placeholder: string;
  size: FieldSize;
  disabled: boolean;
  freeSolo: boolean;
  labels?: typeof EN_COMBOBOX_LABELS;
  onChange: (next: FieldConditionValue) => void;
}) {
  const selectedValues = useMemo(
    () =>
      Array.from(
        new Set(
          value.conditionValue
            ? value.conditionValue
                .split('\n')
                .map((v) => v.trim())
                .filter(Boolean)
            : []
        )
      ),
    [value.conditionValue]
  );

  return (
    <MultiCombobox
      label={label}
      placeholder={placeholder}
      values={selectedValues}
      options={options}
      width='md'
      size={size}
      disabled={disabled}
      freeSolo={freeSolo}
      labels={labels}
      onChange={(values) => onChange({ ...value, conditionValue: values.join('\n') })}
    />
  );
}
