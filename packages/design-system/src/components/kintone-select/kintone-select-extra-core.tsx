import {
  Building2,
  Calendar,
  GitCommitHorizontal,
  LayoutList,
  SquareDashed,
  User,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { ComboboxOption } from '../combobox';
import type { KintoneFieldLabelLang } from './kintone-select-core';

// ─── 一覧（View） ──────────────────────────────────

export interface KintoneViewLike {
  id: string;
  name: string;
  type: string;
  index?: string | number;
  disabled?: boolean;
}

const VIEW_TYPE_LABELS_JA: Record<string, string> = {
  LIST: '一覧',
  CALENDAR: 'カレンダー',
  CUSTOM: 'カスタマイズ',
};

const VIEW_TYPE_LABELS_EN: Record<string, string> = {
  LIST: 'List',
  CALENDAR: 'Calendar',
  CUSTOM: 'Custom',
};

export function getKintoneViewTypeLabel(type: string, lang: KintoneFieldLabelLang = 'ja'): string {
  const dict = lang === 'en' ? VIEW_TYPE_LABELS_EN : VIEW_TYPE_LABELS_JA;
  return dict[type] ?? type;
}

export function getKintoneViewTypeIcon(type: string, size = 16): ReactNode {
  switch (type) {
    case 'CALENDAR':
      return <Calendar size={size} strokeWidth={1.75} />;
    default:
      return <LayoutList size={size} strokeWidth={1.75} />;
  }
}

export interface ViewComboboxOptionParams<TView extends KintoneViewLike> {
  lang?: KintoneFieldLabelLang;
  filterTypes?: readonly string[];
  excludeTypes?: readonly string[];
  formatMeta?: (view: TView) => string;
  showIcon?: boolean;
}

export function normalizeKintoneViews<TView extends KintoneViewLike>(
  views: readonly TView[] | Record<string, TView>
): TView[] {
  const list = Array.isArray(views)
    ? [...views]
    : Object.entries(views).map(([name, view]) => ({ ...view, name: view.name || name }));
  return list.sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0));
}

export function toViewComboboxOptions<TView extends KintoneViewLike>(
  views: readonly TView[] | Record<string, TView>,
  params: ViewComboboxOptionParams<TView> = {}
): ComboboxOption[] {
  const { lang = 'ja', filterTypes, excludeTypes, formatMeta, showIcon = true } = params;
  const allowSet = filterTypes ? new Set(filterTypes) : null;
  const denySet = excludeTypes ? new Set(excludeTypes) : null;

  return normalizeKintoneViews(views)
    .filter((view) => {
      if (allowSet && !allowSet.has(view.type)) return false;
      if (denySet?.has(view.type)) return false;
      return true;
    })
    .map((view) => {
      const typeLabel = getKintoneViewTypeLabel(view.type, lang);
      const meta = formatMeta ? formatMeta(view) : `ID: ${view.id} · ${typeLabel}`;
      return {
        value: view.id,
        label: view.name,
        meta,
        icon: showIcon ? getKintoneViewTypeIcon(view.type, 16) : undefined,
        disabled: view.disabled,
        keywords: [view.id, view.type, typeLabel],
      };
    });
}

// ─── スペース要素（SPACER） ─────────────────────────

export interface KintoneLayoutElementLike {
  type?: string;
  elementId?: string;
}

export interface KintoneLayoutRowLike {
  type?: string;
  fields?: readonly KintoneLayoutElementLike[];
  layout?: readonly KintoneLayoutRowLike[];
}

/**
 * kintone フォームレイアウト配列から `SPACER` の `elementId` を重複排除して抽出する。
 * `GROUP` 内にネストされた行も再帰的に走査する。
 */
export function extractSpacerIdsFromLayout(
  layout: readonly KintoneLayoutRowLike[] | undefined | null
): string[] {
  if (!layout || layout.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const result: string[] = [];

  const visit = (rows: readonly KintoneLayoutRowLike[]) => {
    for (const row of rows) {
      if (row.type === 'GROUP' && Array.isArray(row.layout)) {
        visit(row.layout);
        continue;
      }
      if (!Array.isArray(row.fields)) {
        continue;
      }
      for (const field of row.fields) {
        if (field.type === 'SPACER' && field.elementId && !seen.has(field.elementId)) {
          seen.add(field.elementId);
          result.push(field.elementId);
        }
      }
    }
  };

  visit(layout);
  return result;
}

export interface SpaceComboboxOptionParams {
  lang?: KintoneFieldLabelLang;
  showIcon?: boolean;
}

export function toSpaceComboboxOptions(
  spaceIds: readonly string[],
  params: SpaceComboboxOptionParams = {}
): ComboboxOption[] {
  const { lang = 'ja', showIcon = true } = params;
  const meta = lang === 'en' ? 'Spacer element ID' : 'スペース要素ID';
  const uniqueIds = Array.from(new Set(spaceIds.filter((id) => id.trim() !== '')));
  return uniqueIds.map((id) => ({
    value: id,
    label: id,
    meta,
    icon: showIcon ? <SquareDashed size={16} strokeWidth={1.75} /> : undefined,
    keywords: [id],
  }));
}

// ─── プロセス管理ステータス・アクション ──────────────

export interface KintoneStatusStateLike {
  name: string;
  index: string | number;
  disabled?: boolean;
}

export interface KintoneStatusActionLike {
  name: string;
  from: string;
  to: string;
  disabled?: boolean;
}

export interface StatusComboboxOptionParams<TState extends KintoneStatusStateLike> {
  lang?: KintoneFieldLabelLang;
  formatMeta?: (state: TState) => string;
  showIcon?: boolean;
}

export function normalizeKintoneStatuses<TState extends KintoneStatusStateLike>(
  statuses: readonly TState[] | Record<string, TState>
): TState[] {
  const list = Array.isArray(statuses) ? [...statuses] : Object.values(statuses);
  return list.sort((a, b) => Number(a.index) - Number(b.index));
}

export function toStatusComboboxOptions<TState extends KintoneStatusStateLike>(
  statuses: readonly TState[] | Record<string, TState>,
  params: StatusComboboxOptionParams<TState> = {}
): ComboboxOption[] {
  const { lang = 'ja', formatMeta, showIcon = true } = params;
  const orderPrefix = lang === 'en' ? 'Order: ' : '順番: ';
  return normalizeKintoneStatuses(statuses).map((state) => ({
    value: state.name,
    label: state.name,
    meta: formatMeta ? formatMeta(state) : `${orderPrefix}${state.index}`,
    icon: showIcon ? <GitCommitHorizontal size={16} strokeWidth={1.75} /> : undefined,
    disabled: state.disabled,
    keywords: [state.name, String(state.index)],
  }));
}

export interface ActionComboboxOptionParams<TAction extends KintoneStatusActionLike> {
  formatMeta?: (action: TAction) => string;
  showIcon?: boolean;
}

export function toActionComboboxOptions<TAction extends KintoneStatusActionLike>(
  actions: readonly TAction[],
  params: ActionComboboxOptionParams<TAction> = {}
): ComboboxOption[] {
  const { formatMeta, showIcon = true } = params;
  // 同一名のアクションが複数ある場合も最初のエントリを代表値として重複排除
  const seen = new Set<string>();
  const uniqueActions = actions.filter((action) => {
    if (seen.has(action.name)) return false;
    seen.add(action.name);
    return true;
  });

  return uniqueActions.map((action) => ({
    value: action.name,
    label: action.name,
    meta: formatMeta ? formatMeta(action) : `${action.from} → ${action.to}`,
    icon: showIcon ? <GitCommitHorizontal size={16} strokeWidth={1.75} /> : undefined,
    disabled: action.disabled,
    keywords: [action.name, action.from, action.to],
  }));
}

// ─── Cybozu エンティティ（ユーザー・グループ・組織） ──

export type EntityComboboxType = 'user' | 'group' | 'organization';

export interface KintoneEntityLike {
  code: string;
  name: string;
  disabled?: boolean;
}

export interface EntityComboboxOptionParams<TEntity extends KintoneEntityLike> {
  lang?: KintoneFieldLabelLang;
  entityType?: EntityComboboxType;
  formatMeta?: (entity: TEntity) => string;
  showIcon?: boolean;
}

export function getEntityIcon(entityType: EntityComboboxType | undefined, size = 16): ReactNode {
  switch (entityType) {
    case 'group':
      return <Users size={size} strokeWidth={1.75} />;
    case 'organization':
      return <Building2 size={size} strokeWidth={1.75} />;
    default:
      return <User size={size} strokeWidth={1.75} />;
  }
}

export function toEntityComboboxOptions<TEntity extends KintoneEntityLike>(
  entities: readonly TEntity[],
  params: EntityComboboxOptionParams<TEntity> = {}
): ComboboxOption[] {
  const { lang = 'ja', entityType = 'user', formatMeta, showIcon = true } = params;
  const codePrefix = lang === 'en' ? 'Code: ' : 'コード: ';
  return entities.map((entity) => ({
    value: entity.code,
    label: entity.name || entity.code,
    meta: formatMeta ? formatMeta(entity) : `${codePrefix}${entity.code}`,
    icon: showIcon ? getEntityIcon(entityType, 16) : undefined,
    disabled: entity.disabled,
    keywords: [entity.code, entity.name],
  }));
}
