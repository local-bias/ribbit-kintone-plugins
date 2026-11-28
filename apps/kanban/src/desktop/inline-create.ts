import { buildColumnFieldInitialValue, type ColumnOption } from '@/lib/column-field';
import { restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

export const KANBAN_INLINE_CREATE_PARAM = 'kanban_inline_create';
export const KANBAN_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE = 'kanban-create-submit-success';
export const KANBAN_INLINE_CREATE_CANCELLED_MESSAGE = 'kanban-create-cancelled';

const INITIAL_VALUES_PARAM = 'kanban_inline_create_values';
const CONDITION_ID_PARAM = 'kanban_inline_create_condition';
const HISTORY_STATE_KEY = 'kanbanInlineCreateCancelGuard';
const MAX_INITIAL_VALUES_PARAM_LENGTH = 8192;
const MAX_FIELD_CODE_LENGTH = 128;
const MAX_STRING_VALUE_LENGTH = 1024;
const MAX_ARRAY_VALUE_LENGTH = 100;

interface InlineCreateInitialValue {
  fieldCode: string;
  value: unknown;
}

interface CreateShowEvent {
  record: Record<string, { value: unknown }>;
}

let isCancelGuardInstalled = false;

const isInlineCreateInitialValue = (value: unknown): value is InlineCreateInitialValue => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const entry = value as { fieldCode?: unknown };
  return (
    typeof entry.fieldCode === 'string' &&
    entry.fieldCode.length > 0 &&
    entry.fieldCode.length <= MAX_FIELD_CODE_LENGTH &&
    'value' in value
  );
};

const parseInitialValues = (): InlineCreateInitialValue[] => {
  const raw = new URLSearchParams(location.search).get(INITIAL_VALUES_PARAM);
  if (!raw) {
    return [];
  }
  if (raw.length > MAX_INITIAL_VALUES_PARAM_LENGTH) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isInlineCreateInitialValue) : [];
  } catch {
    return [];
  }
};

const getInlineCreateCondition = (): PluginCondition | null => {
  const conditionId = new URLSearchParams(location.search).get(CONDITION_ID_PARAM);
  if (!conditionId) {
    return null;
  }

  const { config } = restorePluginConfig();
  return config.conditions.find((condition) => condition.id === conditionId) ?? null;
};

const getAllowedInitialValueFieldCodes = (condition: PluginCondition): Set<string> =>
  new Set([condition.statusFieldCode, condition.columnGroupFieldCode].filter(Boolean));

const isSafeStringValue = (value: unknown): boolean =>
  typeof value === 'string' && value.length <= MAX_STRING_VALUE_LENGTH;

/** `{ code, name? }` のみを持つエンティティ（ユーザー・組織・グループ選択の値）か */
const isSafeEntityValue = (value: unknown): boolean => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const keys = Object.keys(value);
  return (
    keys.length === 1 && keys[0] === 'code' && isSafeStringValue((value as { code: unknown }).code)
  );
};

/**
 * URLパラメータ経由で受け取った初期値を、レコードへ適用してよいか検証する。
 * 対応するカラムフィールドの値の形（文字列 / 文字列配列 / エンティティ配列）のみを許可する。
 */
const canApplyInitialValue = (value: unknown): boolean => {
  if (isSafeStringValue(value)) {
    return true;
  }
  if (!Array.isArray(value) || value.length > MAX_ARRAY_VALUE_LENGTH) {
    return false;
  }
  return value.every((item) => isSafeStringValue(item) || isSafeEntityValue(item));
};

const pushCancelGuardState = (): void => {
  try {
    const currentState =
      typeof history.state === 'object' && history.state !== null && !Array.isArray(history.state)
        ? history.state
        : {};
    history.pushState({ ...currentState, [HISTORY_STATE_KEY]: true }, '', location.href);
  } catch (error) {
    console.warn('[kanban] Failed to install inline create cancel history guard:', error);
  }
};

const postParentMessage = (type: string): void => {
  if (window.parent === window) {
    return;
  }
  window.parent.postMessage({ type }, location.origin);
};

export const isKanbanInlineCreatePage = (): boolean =>
  new URLSearchParams(location.search).has(KANBAN_INLINE_CREATE_PARAM);

export const buildKanbanInlineCreateUrl = (params: {
  condition: PluginCondition;
  status: ColumnOption;
  statusFieldType: string;
  group: ColumnOption | null;
  groupFieldType: string;
}): string => {
  const { condition, status, statusFieldType, group, groupFieldType } = params;

  // 書き込めないフィールドタイプ（ステータス・計算など）は初期値を指定できないため除外する
  const statusValue = buildColumnFieldInitialValue({
    fieldType: statusFieldType,
    targetOption: status,
  });
  const groupValue =
    group?.key && condition.columnGroupFieldCode
      ? buildColumnFieldInitialValue({ fieldType: groupFieldType, targetOption: group })
      : null;

  const initialValues: InlineCreateInitialValue[] = [
    ...(statusValue ? [{ fieldCode: condition.statusFieldCode, value: statusValue.value }] : []),
    ...(groupValue ? [{ fieldCode: condition.columnGroupFieldCode, value: groupValue.value }] : []),
  ].filter(({ fieldCode }) => Boolean(fieldCode));

  const searchParams = new URLSearchParams({
    [KANBAN_INLINE_CREATE_PARAM]: '1',
    [CONDITION_ID_PARAM]: condition.id,
  });
  if (initialValues.length > 0) {
    searchParams.set(INITIAL_VALUES_PARAM, JSON.stringify(initialValues));
  }

  return `${location.pathname}edit?${searchParams.toString()}`;
};

export const installKanbanInlineCreateCancelGuard = (): void => {
  if (isCancelGuardInstalled || window.parent === window) {
    return;
  }

  isCancelGuardInstalled = true;
  pushCancelGuardState();

  window.addEventListener('popstate', () => {
    postParentMessage(KANBAN_INLINE_CREATE_CANCELLED_MESSAGE);
    pushCancelGuardState();
  });
};

export const applyKanbanInlineCreateInitialValues = <TEvent extends CreateShowEvent>(
  event: TEvent
): TEvent => {
  if (!isKanbanInlineCreatePage()) {
    return event;
  }

  const condition = getInlineCreateCondition();
  const allowedFieldCodes = condition ? getAllowedInitialValueFieldCodes(condition) : new Set();

  for (const { fieldCode, value } of parseInitialValues()) {
    if (!condition || !allowedFieldCodes.has(fieldCode)) {
      continue;
    }
    if (!canApplyInitialValue(value)) {
      continue;
    }

    const field = event.record[fieldCode];
    if (field) {
      field.value = value;
    }
  }

  installKanbanInlineCreateCancelGuard();
  return event;
};

export const postKanbanInlineCreateSubmitSuccess = (): void => {
  postParentMessage(KANBAN_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE);
};
