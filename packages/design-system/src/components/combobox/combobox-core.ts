import type { ReactNode } from 'react';
import type { FieldSize, FieldWidth } from '../text-field';

export interface ComboboxOption {
  /** 一意な値（フィールドコード・アプリ ID・ユーザーコード等） */
  value: string;
  /** 主表示ラベル（フィールド名・アプリ名・ユーザー名等） */
  label: string;
  /** 上段に表示する補助メタ情報（例: "id: 12" / "コード: customer_name"） */
  meta?: string;
  /** グループ見出し（例: サブテーブル名・組織名等） */
  group?: string;
  /** value / label / meta / group に加えて検索対象へ含めるキーワード */
  keywords?: readonly string[];
  /** 選択不可フラグ */
  disabled?: boolean;
  /** 先頭に表示するアイコン・アバター等 */
  icon?: ReactNode;
}

export interface ComboboxLabels {
  clear: string;
  toggle: string;
  noOptions: string;
  loading: string;
  removeItem: (label: string) => string;
  moreItemsNotice: (shown: number, total: number) => string;
}

export const DEFAULT_COMBOBOX_LABELS: ComboboxLabels = {
  clear: '選択をクリア',
  toggle: '選択肢を開く',
  noOptions: '一致する候補がありません',
  loading: '読み込み中...',
  removeItem: (label) => `${label} を削除`,
  moreItemsNotice: (shown, total) =>
    `先頭 ${shown} 件を表示中（全 ${total} 件）。文字を入力して絞り込んでください`,
};

export interface ComboboxBaseProps {
  id?: string;
  label: string;
  options: readonly ComboboxOption[];
  placeholder?: string;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  size?: FieldSize;
  disabled?: boolean;
  loading?: boolean;
  clearable?: boolean;
  /** 候補が大量にある場合の最大描画件数（既定: 200） */
  maxVisibleOptions?: number;
  /** カスタム検索フィルタ（未指定時はスペース区切り AND 部分一致） */
  filterOption?: (option: ComboboxOption, query: string) => boolean;
  labels?: Partial<ComboboxLabels>;
  shrinkLabel?: boolean;
  name?: string;
  required?: boolean;
}

export interface ComboboxProps extends ComboboxBaseProps {
  value: string;
  onChange: (value: string, option: ComboboxOption | null) => void;
  /** `true` のとき選択肢にない任意文字列の入力・確定を許可する */
  freeSolo?: boolean;
}

export interface MultiComboboxProps extends ComboboxBaseProps {
  values: readonly string[];
  onChange: (values: string[], options: ComboboxOption[]) => void;
  /** 候補を選択してもドロップダウンを閉じず連続選択できるようにする（既定: `true`） */
  disableCloseOnSelect?: boolean;
  /** `true` のとき選択肢にない任意文字列を Enter で追加できる */
  freeSolo?: boolean;
}

export interface ComboboxGroupSection {
  group: string | null;
  items: Array<{ option: ComboboxOption; flatIndex: number }>;
}

/**
 * 既定のフィルタ関数。
 * `label` / `value` / `meta` / `group` / `keywords` を対象に、
 * 空白区切り AND・大文字小文字無視の部分一致で絞り込む。
 */
export function defaultFilterOption(option: ComboboxOption, rawQuery: string): boolean {
  const normalized = rawQuery.trim().toLowerCase();
  if (!normalized) {
    return true;
  }
  const tokens = normalized.split(/\s+/);
  const haystack = [
    option.label,
    option.value,
    option.meta ?? '',
    option.group ?? '',
    ...(option.keywords ?? []),
  ]
    .join(' ')
    .toLowerCase();

  return tokens.every((token) => haystack.includes(token));
}

/**
 * 表示候補を `group` ごとにグルーピングし、キーボード操作用の連番 `flatIndex` を割り当てる。
 * グループ指定のない項目は先頭（または出現順）にまとめ、同じグループ名が出現した場合は既存グループへ集約する。
 */
export function buildComboboxSections(options: readonly ComboboxOption[]): {
  sections: ComboboxGroupSection[];
  flatOptions: ComboboxOption[];
} {
  const grouped = new Map<string | null, ComboboxOption[]>();
  for (const option of options) {
    const trimmedGroup = option.group?.trim();
    const key = trimmedGroup ? trimmedGroup : null;
    const list = grouped.get(key);
    if (list) {
      list.push(option);
    } else {
      grouped.set(key, [option]);
    }
  }

  const sections: ComboboxGroupSection[] = [];
  const flatOptions: ComboboxOption[] = [];
  let flatIndex = 0;

  for (const [group, list] of grouped.entries()) {
    const items: Array<{ option: ComboboxOption; flatIndex: number }> = [];
    for (const option of list) {
      items.push({ option, flatIndex });
      flatOptions.push(option);
      flatIndex += 1;
    }
    sections.push({ group, items });
  }

  return { sections, flatOptions };
}

/**
 * 指定方向（+1 / -1）で次に選択可能な（`disabled` でない）候補のインデックスを探す。
 * 有効な候補が 1 件もなければ `-1` を返す。
 */
export function findNextEnabledIndex(
  options: readonly ComboboxOption[],
  currentIndex: number,
  delta: 1 | -1
): number {
  const count = options.length;
  if (count === 0) {
    return -1;
  }

  const start = currentIndex < 0 ? (delta === 1 ? -1 : count) : currentIndex;
  for (let step = 1; step <= count; step += 1) {
    const next = (start + delta * step + count * 2) % count;
    if (!options[next]?.disabled) {
      return next;
    }
  }
  return -1;
}
