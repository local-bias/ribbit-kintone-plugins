import {
  AlignLeft,
  AppWindow,
  Calendar,
  CheckSquare,
  FileText,
  Hash,
  Paperclip,
  Table2,
  Type,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { ComboboxLabels, ComboboxOption } from '../combobox';

/**
 * kintone アプリ情報の最小構造型。
 * `@konomi-app/kintone-utilities` の `kintoneAPI.App` をそのまま渡せる構造的部分型としている。
 */
export interface KintoneAppLike {
  appId: string;
  name: string;
  code?: string;
  spaceId?: string | null;
  description?: string;
  disabled?: boolean;
}

/**
 * kintone フィールド情報の最小構造型。
 * `kintoneAPI.FieldProperty` や独自サマリーオブジェクトを変換なしでそのまま渡せる。
 */
export interface KintoneFieldLike {
  code: string;
  type: string;
  label?: string;
  /** 複数アプリ結合 UI 等でアプリ名を併記したい場合に指定 */
  appName?: string;
  /** 任意のグループ見出しを上書きしたい場合に指定 */
  group?: string;
  disabled?: boolean;
}

export type KintoneFieldLabelLang = 'ja' | 'en';

const FIELD_TYPE_LABELS_JA: Record<string, string> = {
  SINGLE_LINE_TEXT: '文字列（1行）',
  MULTI_LINE_TEXT: '文字列（複数行）',
  RICH_TEXT: 'リッチエディター',
  NUMBER: '数値',
  CALC: '計算',
  DATE: '日付',
  TIME: '時刻',
  DATETIME: '日時',
  FILE: '添付ファイル',
  CHECK_BOX: 'チェックボックス',
  RADIO_BUTTON: 'ラジオボタン',
  DROP_DOWN: 'ドロップダウン',
  MULTI_SELECT: '複数選択',
  USER_SELECT: 'ユーザー選択',
  ORGANIZATION_SELECT: '組織選択',
  GROUP_SELECT: 'グループ選択',
  SUBTABLE: 'テーブル',
  RECORD_NUMBER: 'レコード番号',
  CREATOR: '作成者',
  CREATED_TIME: '作成日時',
  MODIFIER: '更新者',
  UPDATED_TIME: '更新日時',
  STATUS: 'ステータス',
  STATUS_ASSIGNEE: '作業者',
  CATEGORY: 'カテゴリー',
  LINK: 'リンク',
  REFERENCE_TABLE: '関連レコード一覧',
  GROUP: 'グループ',
};

const FIELD_TYPE_LABELS_EN: Record<string, string> = {
  SINGLE_LINE_TEXT: 'Text',
  MULTI_LINE_TEXT: 'Text area',
  RICH_TEXT: 'Rich text',
  NUMBER: 'Number',
  CALC: 'Calculated',
  DATE: 'Date',
  TIME: 'Time',
  DATETIME: 'Date and time',
  FILE: 'Attachment',
  CHECK_BOX: 'Check box',
  RADIO_BUTTON: 'Radio button',
  DROP_DOWN: 'Drop-down',
  MULTI_SELECT: 'Multi-choice',
  USER_SELECT: 'User selection',
  ORGANIZATION_SELECT: 'Department selection',
  GROUP_SELECT: 'Group selection',
  SUBTABLE: 'Table',
  RECORD_NUMBER: 'Record number',
  CREATOR: 'Created by',
  CREATED_TIME: 'Created datetime',
  MODIFIER: 'Updated by',
  UPDATED_TIME: 'Updated datetime',
  STATUS: 'Status',
  STATUS_ASSIGNEE: 'Assignee',
  CATEGORY: 'Category',
  LINK: 'Link',
  REFERENCE_TABLE: 'Related records',
  GROUP: 'Field group',
};

export const EN_COMBOBOX_LABELS: ComboboxLabels = {
  clear: 'Clear selection',
  toggle: 'Toggle options',
  noOptions: 'No matching options',
  loading: 'Loading...',
  removeItem: (label) => `Remove ${label}`,
  moreItemsNotice: (shown, total) =>
    `Showing first ${shown} of ${total} items. Type to narrow down.`,
};

/**
 * kintone フィールド型コードから表示用ラベルを返す。
 */
export function getKintoneFieldTypeLabel(type: string, lang: KintoneFieldLabelLang = 'ja'): string {
  const dict = lang === 'en' ? FIELD_TYPE_LABELS_EN : FIELD_TYPE_LABELS_JA;
  return dict[type] ?? type;
}

/**
 * kintone フィールド型コードに対応する Lucide アイコンを返す。
 * `size` 属性を直接指定するため、Shadow DOM / ライト DOM のどちらでも意図通りの寸法で描画される。
 */
export function getKintoneFieldTypeIcon(type: string, size = 16): ReactNode {
  switch (type) {
    case 'SINGLE_LINE_TEXT':
    case 'LINK':
      return <Type size={size} strokeWidth={1.75} />;
    case 'MULTI_LINE_TEXT':
    case 'RICH_TEXT':
      return <AlignLeft size={size} strokeWidth={1.75} />;
    case 'FILE':
      return <Paperclip size={size} strokeWidth={1.75} />;
    case 'NUMBER':
    case 'CALC':
    case 'RECORD_NUMBER':
      return <Hash size={size} strokeWidth={1.75} />;
    case 'DATE':
    case 'TIME':
    case 'DATETIME':
    case 'CREATED_TIME':
    case 'UPDATED_TIME':
      return <Calendar size={size} strokeWidth={1.75} />;
    case 'CHECK_BOX':
    case 'RADIO_BUTTON':
    case 'DROP_DOWN':
    case 'MULTI_SELECT':
    case 'STATUS':
    case 'CATEGORY':
      return <CheckSquare size={size} strokeWidth={1.75} />;
    case 'USER_SELECT':
    case 'ORGANIZATION_SELECT':
    case 'GROUP_SELECT':
    case 'CREATOR':
    case 'MODIFIER':
    case 'STATUS_ASSIGNEE':
      return <Users size={size} strokeWidth={1.75} />;
    case 'SUBTABLE':
    case 'REFERENCE_TABLE':
      return <Table2 size={size} strokeWidth={1.75} />;
    default:
      return <FileText size={size} strokeWidth={1.75} />;
  }
}

export interface AppComboboxOptionParams<TApp extends KintoneAppLike> {
  lang?: KintoneFieldLabelLang;
  /** カスタムメタ表示（省略時は ID・アプリコード・スペースID を連結表示） */
  formatMeta?: (app: TApp) => string;
  /** スペースID単位でグループ見出しを付けるか */
  groupBySpace?: boolean;
  /** アイコン表示を無効化したい場合 false（既定: true） */
  showIcon?: boolean;
}

/**
 * kintone アプリ配列を `Combobox` 用のリッチな 2 段表示オプションへ変換する。
 */
export function toAppComboboxOptions<TApp extends KintoneAppLike>(
  apps: readonly TApp[],
  params: AppComboboxOptionParams<TApp> = {}
): ComboboxOption[] {
  const { lang = 'ja', formatMeta, groupBySpace = false, showIcon = true } = params;
  const codePrefix = lang === 'en' ? 'Code: ' : 'コード: ';
  const spacePrefix = lang === 'en' ? 'Space: ' : 'スペースID: ';
  const noSpaceGroup = lang === 'en' ? 'Default space' : '通常スペース';

  return apps.map((app) => {
    const meta = formatMeta
      ? formatMeta(app)
      : [
          `ID: ${app.appId}`,
          app.code ? `${codePrefix}${app.code}` : '',
          app.spaceId ? `${spacePrefix}${app.spaceId}` : '',
        ]
          .filter(Boolean)
          .join(' · ');

    return {
      value: app.appId,
      label: app.name,
      meta,
      group: groupBySpace
        ? app.spaceId
          ? `${spacePrefix}${app.spaceId}`
          : noSpaceGroup
        : undefined,
      icon: showIcon ? <AppWindow size={16} strokeWidth={1.75} /> : undefined,
      disabled: app.disabled,
      keywords: [app.appId, app.code ?? '', app.description ?? ''],
    };
  });
}

export type FieldGroupBy = 'none' | 'type' | 'app';

export interface FieldComboboxOptionParams<TField extends KintoneFieldLike> {
  lang?: KintoneFieldLabelLang;
  /** 含めるフィールド型コード（指定時は一致する型のみ表示） */
  filterTypes?: readonly string[];
  /** 除外するフィールド型コード */
  excludeTypes?: readonly string[];
  /** グループ見出しの単位（既定: 'none'） */
  groupBy?: FieldGroupBy;
  /** カスタムメタ表示（省略時はコード・型名・任意でアプリ名を表示） */
  formatMeta?: (field: TField) => string;
  /** アイコン表示を無効化したい場合 false（既定: true） */
  showIcon?: boolean;
}

/**
 * `getFormFields` の `properties`（Record）または配列を正規化する。
 */
export function normalizeKintoneFields<TField extends KintoneFieldLike>(
  fields: readonly TField[] | Record<string, TField>
): TField[] {
  return Array.isArray(fields) ? [...fields] : Object.values(fields);
}

/**
 * kintone フィールド一覧を `Combobox` 用のリッチな 2 段表示オプションへ変換する。
 */
export function toFieldComboboxOptions<TField extends KintoneFieldLike>(
  fields: readonly TField[] | Record<string, TField>,
  params: FieldComboboxOptionParams<TField> = {}
): ComboboxOption[] {
  const {
    lang = 'ja',
    filterTypes,
    excludeTypes,
    groupBy = 'none',
    formatMeta,
    showIcon = true,
  } = params;

  const allowSet = filterTypes ? new Set(filterTypes) : null;
  const denySet = excludeTypes ? new Set(excludeTypes) : null;
  const codePrefix = lang === 'en' ? 'Code: ' : 'コード: ';

  const list = normalizeKintoneFields(fields).filter((field) => {
    if (allowSet && !allowSet.has(field.type)) return false;
    if (denySet?.has(field.type)) return false;
    return true;
  });

  return list.map((field) => {
    const typeLabel = getKintoneFieldTypeLabel(field.type, lang);
    const displayLabel = field.label && field.label.trim() !== '' ? field.label : field.code;

    const meta = formatMeta
      ? formatMeta(field)
      : [field.appName ? `【${field.appName}】` : '', `${codePrefix}${field.code} · ${typeLabel}`]
          .filter(Boolean)
          .join(' ');

    const group =
      field.group ??
      (groupBy === 'type' ? typeLabel : groupBy === 'app' ? field.appName : undefined);

    return {
      value: field.code,
      label: displayLabel,
      meta,
      group,
      icon: showIcon ? getKintoneFieldTypeIcon(field.type, 16) : undefined,
      disabled: field.disabled,
      keywords: [field.code, field.type, typeLabel, field.appName ?? ''],
    };
  });
}
