import { useMemo } from 'react';
import { Combobox, type ComboboxBaseProps, MultiCombobox } from '../combobox';
import { EN_COMBOBOX_LABELS } from './kintone-select-core';
import {
  type ActionComboboxOptionParams,
  type EntityComboboxOptionParams,
  extractSpacerIdsFromLayout,
  type KintoneEntityLike,
  type KintoneLayoutRowLike,
  type KintoneStatusActionLike,
  type KintoneStatusStateLike,
  type KintoneViewLike,
  normalizeKintoneStatuses,
  normalizeKintoneViews,
  type SpaceComboboxOptionParams,
  type StatusComboboxOptionParams,
  toActionComboboxOptions,
  toEntityComboboxOptions,
  toSpaceComboboxOptions,
  toStatusComboboxOptions,
  toViewComboboxOptions,
  type ViewComboboxOptionParams,
} from './kintone-select-extra-core';

type OmittedComboboxProps = 'options' | 'onChange' | 'value';

// ─── ViewCombobox / MultiViewCombobox ──────────────

export interface ViewComboboxProps<TView extends KintoneViewLike = KintoneViewLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    ViewComboboxOptionParams<TView> {
  views: readonly TView[] | Record<string, TView>;
  value: string;
  onChange: (viewId: string, view: TView | null) => void;
}

export function ViewCombobox<TView extends KintoneViewLike = KintoneViewLike>({
  views,
  value,
  onChange,
  lang,
  filterTypes,
  excludeTypes,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  ...rest
}: ViewComboboxProps<TView>) {
  const filterKey = filterTypes ? filterTypes.join('\0') : null;
  const excludeKey = excludeTypes ? excludeTypes.join('\0') : null;
  const stableFilter = useMemo(
    () => (filterKey === null ? undefined : filterKey.split('\0')),
    [filterKey]
  );
  const stableExclude = useMemo(
    () => (excludeKey === null ? undefined : excludeKey.split('\0')),
    [excludeKey]
  );

  const viewMap = useMemo(
    () => new Map(normalizeKintoneViews(views).map((view) => [view.id, view])),
    [views]
  );
  const options = useMemo(
    () =>
      toViewComboboxOptions(views, {
        lang,
        filterTypes: stableFilter,
        excludeTypes: stableExclude,
        formatMeta,
        showIcon,
      }),
    [views, lang, stableFilter, stableExclude, formatMeta, showIcon]
  );

  const defaultPlaceholder = lang === 'en' ? 'Search by view name or ID...' : '一覧名・IDで検索...';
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
      onChange={(nextId) => onChange(nextId, viewMap.get(nextId) ?? null)}
    />
  );
}

export interface MultiViewComboboxProps<TView extends KintoneViewLike = KintoneViewLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    ViewComboboxOptionParams<TView> {
  views: readonly TView[] | Record<string, TView>;
  values: readonly string[];
  onChange: (viewIds: string[], selectedViews: TView[]) => void;
  disableCloseOnSelect?: boolean;
}

export function MultiViewCombobox<TView extends KintoneViewLike = KintoneViewLike>({
  views,
  values,
  onChange,
  lang,
  filterTypes,
  excludeTypes,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  disableCloseOnSelect = true,
  ...rest
}: MultiViewComboboxProps<TView>) {
  const filterKey = filterTypes ? filterTypes.join('\0') : null;
  const excludeKey = excludeTypes ? excludeTypes.join('\0') : null;
  const stableFilter = useMemo(
    () => (filterKey === null ? undefined : filterKey.split('\0')),
    [filterKey]
  );
  const stableExclude = useMemo(
    () => (excludeKey === null ? undefined : excludeKey.split('\0')),
    [excludeKey]
  );

  const viewMap = useMemo(
    () => new Map(normalizeKintoneViews(views).map((view) => [view.id, view])),
    [views]
  );
  const options = useMemo(
    () =>
      toViewComboboxOptions(views, {
        lang,
        filterTypes: stableFilter,
        excludeTypes: stableExclude,
        formatMeta,
        showIcon,
      }),
    [views, lang, stableFilter, stableExclude, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select views...' : '一覧名・IDで検索して追加...';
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
      onChange={(nextIds) => {
        const selected = nextIds
          .map((id) => viewMap.get(id))
          .filter((item): item is TView => item !== undefined);
        onChange(nextIds, selected);
      }}
    />
  );
}

// ─── SpaceCombobox / MultiSpaceCombobox ────────────

export interface SpaceComboboxProps
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    SpaceComboboxOptionParams {
  /** スペース要素 ID の配列（`layout` 指定時は不要） */
  spaceIds?: readonly string[];
  /** `getFormLayout` の `layout` 配列（`GROUP` 内ネストも再帰抽出） */
  layout?: readonly KintoneLayoutRowLike[];
  value: string;
  onChange: (elementId: string) => void;
  freeSolo?: boolean;
}

export function SpaceCombobox({
  spaceIds,
  layout,
  value,
  onChange,
  lang,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  freeSolo = false,
  ...rest
}: SpaceComboboxProps) {
  const options = useMemo(() => {
    const ids = spaceIds ?? extractSpacerIdsFromLayout(layout);
    return toSpaceComboboxOptions(ids, { lang, showIcon });
  }, [spaceIds, layout, lang, showIcon]);

  const defaultPlaceholder =
    lang === 'en' ? 'Search spacer element ID...' : 'スペース要素IDで検索...';
  const mergedLabels = lang === 'en' ? { ...EN_COMBOBOX_LABELS, ...labels } : labels;

  return (
    <Combobox
      {...rest}
      value={value}
      options={options}
      width={width}
      clearable={clearable}
      freeSolo={freeSolo}
      placeholder={placeholder ?? defaultPlaceholder}
      labels={mergedLabels}
      onChange={(nextId) => onChange(nextId)}
    />
  );
}

export interface MultiSpaceComboboxProps
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    SpaceComboboxOptionParams {
  spaceIds?: readonly string[];
  layout?: readonly KintoneLayoutRowLike[];
  values: readonly string[];
  onChange: (elementIds: string[]) => void;
  freeSolo?: boolean;
  disableCloseOnSelect?: boolean;
}

export function MultiSpaceCombobox({
  spaceIds,
  layout,
  values,
  onChange,
  lang,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  freeSolo = false,
  disableCloseOnSelect = true,
  ...rest
}: MultiSpaceComboboxProps) {
  const options = useMemo(() => {
    const ids = spaceIds ?? extractSpacerIdsFromLayout(layout);
    return toSpaceComboboxOptions(ids, { lang, showIcon });
  }, [spaceIds, layout, lang, showIcon]);

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select spacer IDs...' : 'スペース要素IDで検索して追加...';
  const mergedLabels = lang === 'en' ? { ...EN_COMBOBOX_LABELS, ...labels } : labels;

  return (
    <MultiCombobox
      {...rest}
      values={values}
      options={options}
      width={width}
      clearable={clearable}
      freeSolo={freeSolo}
      disableCloseOnSelect={disableCloseOnSelect}
      placeholder={placeholder ?? defaultPlaceholder}
      labels={mergedLabels}
      onChange={(nextIds) => onChange(nextIds)}
    />
  );
}

// ─── StatusCombobox / MultiStatusCombobox ──────────

export interface StatusComboboxProps<TState extends KintoneStatusStateLike = KintoneStatusStateLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    StatusComboboxOptionParams<TState> {
  statuses: readonly TState[] | Record<string, TState>;
  value: string;
  onChange: (statusName: string, state: TState | null) => void;
}

export function StatusCombobox<TState extends KintoneStatusStateLike = KintoneStatusStateLike>({
  statuses,
  value,
  onChange,
  lang,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  ...rest
}: StatusComboboxProps<TState>) {
  const statusMap = useMemo(
    () => new Map(normalizeKintoneStatuses(statuses).map((state) => [state.name, state])),
    [statuses]
  );
  const options = useMemo(
    () => toStatusComboboxOptions(statuses, { lang, formatMeta, showIcon }),
    [statuses, lang, formatMeta, showIcon]
  );

  const defaultPlaceholder = lang === 'en' ? 'Search status...' : 'ステータス名で検索...';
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
      onChange={(nextName) => onChange(nextName, statusMap.get(nextName) ?? null)}
    />
  );
}

export interface MultiStatusComboboxProps<
  TState extends KintoneStatusStateLike = KintoneStatusStateLike,
> extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    StatusComboboxOptionParams<TState> {
  statuses: readonly TState[] | Record<string, TState>;
  values: readonly string[];
  onChange: (statusNames: string[], selectedStates: TState[]) => void;
  disableCloseOnSelect?: boolean;
}

export function MultiStatusCombobox<
  TState extends KintoneStatusStateLike = KintoneStatusStateLike,
>({
  statuses,
  values,
  onChange,
  lang,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  disableCloseOnSelect = true,
  ...rest
}: MultiStatusComboboxProps<TState>) {
  const statusMap = useMemo(
    () => new Map(normalizeKintoneStatuses(statuses).map((state) => [state.name, state])),
    [statuses]
  );
  const options = useMemo(
    () => toStatusComboboxOptions(statuses, { lang, formatMeta, showIcon }),
    [statuses, lang, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select statuses...' : 'ステータス名で検索して追加...';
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
      onChange={(nextNames) => {
        const selected = nextNames
          .map((name) => statusMap.get(name))
          .filter((item): item is TState => item !== undefined);
        onChange(nextNames, selected);
      }}
    />
  );
}

// ─── ActionCombobox / MultiActionCombobox ──────────

export interface ActionComboboxProps<
  TAction extends KintoneStatusActionLike = KintoneStatusActionLike,
> extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    ActionComboboxOptionParams<TAction> {
  actions: readonly TAction[];
  value: string;
  onChange: (actionName: string, action: TAction | null) => void;
  lang?: 'ja' | 'en';
}

export function ActionCombobox<TAction extends KintoneStatusActionLike = KintoneStatusActionLike>({
  actions,
  value,
  onChange,
  lang,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  ...rest
}: ActionComboboxProps<TAction>) {
  const actionMap = useMemo(() => {
    const map = new Map<string, TAction>();
    for (const action of actions) {
      if (!map.has(action.name)) map.set(action.name, action);
    }
    return map;
  }, [actions]);

  const options = useMemo(
    () => toActionComboboxOptions(actions, { formatMeta, showIcon }),
    [actions, formatMeta, showIcon]
  );

  const defaultPlaceholder = lang === 'en' ? 'Search action...' : 'アクション名で検索...';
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
      onChange={(nextName) => onChange(nextName, actionMap.get(nextName) ?? null)}
    />
  );
}

export interface MultiActionComboboxProps<
  TAction extends KintoneStatusActionLike = KintoneStatusActionLike,
> extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    ActionComboboxOptionParams<TAction> {
  actions: readonly TAction[];
  values: readonly string[];
  onChange: (actionNames: string[], selectedActions: TAction[]) => void;
  disableCloseOnSelect?: boolean;
  lang?: 'ja' | 'en';
}

export function MultiActionCombobox<
  TAction extends KintoneStatusActionLike = KintoneStatusActionLike,
>({
  actions,
  values,
  onChange,
  lang,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  disableCloseOnSelect = true,
  ...rest
}: MultiActionComboboxProps<TAction>) {
  const actionMap = useMemo(() => {
    const map = new Map<string, TAction>();
    for (const action of actions) {
      if (!map.has(action.name)) map.set(action.name, action);
    }
    return map;
  }, [actions]);

  const options = useMemo(
    () => toActionComboboxOptions(actions, { formatMeta, showIcon }),
    [actions, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select actions...' : 'アクション名で検索して追加...';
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
      onChange={(nextNames) => {
        const selected = nextNames
          .map((name) => actionMap.get(name))
          .filter((item): item is TAction => item !== undefined);
        onChange(nextNames, selected);
      }}
    />
  );
}

// ─── EntityCombobox / MultiEntityCombobox ──────────

export interface EntityComboboxProps<TEntity extends KintoneEntityLike = KintoneEntityLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    EntityComboboxOptionParams<TEntity> {
  entities: readonly TEntity[];
  value: string;
  onChange: (code: string, entity: TEntity | null) => void;
}

export function EntityCombobox<TEntity extends KintoneEntityLike = KintoneEntityLike>({
  entities,
  value,
  onChange,
  lang,
  entityType,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'lg',
  clearable = true,
  ...rest
}: EntityComboboxProps<TEntity>) {
  const entityMap = useMemo(
    () => new Map(entities.map((entity) => [entity.code, entity])),
    [entities]
  );
  const options = useMemo(
    () => toEntityComboboxOptions(entities, { lang, entityType, formatMeta, showIcon }),
    [entities, lang, entityType, formatMeta, showIcon]
  );

  const defaultPlaceholder = lang === 'en' ? 'Search by name or code...' : '名前・コードで検索...';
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
      onChange={(nextCode) => onChange(nextCode, entityMap.get(nextCode) ?? null)}
    />
  );
}

export interface MultiEntityComboboxProps<TEntity extends KintoneEntityLike = KintoneEntityLike>
  extends Omit<ComboboxBaseProps, OmittedComboboxProps>,
    EntityComboboxOptionParams<TEntity> {
  entities: readonly TEntity[];
  values: readonly string[];
  onChange: (codes: string[], selectedEntities: TEntity[]) => void;
  disableCloseOnSelect?: boolean;
}

export function MultiEntityCombobox<TEntity extends KintoneEntityLike = KintoneEntityLike>({
  entities,
  values,
  onChange,
  lang,
  entityType,
  formatMeta,
  showIcon,
  placeholder,
  labels,
  width = 'full',
  clearable = true,
  disableCloseOnSelect = true,
  ...rest
}: MultiEntityComboboxProps<TEntity>) {
  const entityMap = useMemo(
    () => new Map(entities.map((entity) => [entity.code, entity])),
    [entities]
  );
  const options = useMemo(
    () => toEntityComboboxOptions(entities, { lang, entityType, formatMeta, showIcon }),
    [entities, lang, entityType, formatMeta, showIcon]
  );

  const defaultPlaceholder =
    lang === 'en' ? 'Search and select...' : '名前・コードで検索して追加...';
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
          .map((code) => entityMap.get(code))
          .filter((item): item is TEntity => item !== undefined);
        onChange(nextCodes, selected);
      }}
    />
  );
}
