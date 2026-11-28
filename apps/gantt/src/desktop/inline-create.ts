import { restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import type { CategoryPathEntry } from './hooks/use-gantt-layout';
import { buildCategoryFieldValue, formatDate } from './record-operations';

export const GANTT_INLINE_CREATE_PARAM = 'gantt_inline_create';
export const GANTT_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE = 'gantt-create-submit-success';
export const GANTT_INLINE_CREATE_CANCELLED_MESSAGE = 'gantt-create-cancelled';

const INITIAL_VALUES_PARAM = 'gantt_inline_create_values';
const CONDITION_ID_PARAM = 'gantt_inline_create_condition';
const HISTORY_STATE_KEY = 'ganttInlineCreateCancelGuard';
const MAX_INITIAL_VALUES_PARAM_LENGTH = 8192;
const MAX_FIELD_CODE_LENGTH = 128;
const DATE_VALUE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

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
  new Set(
    [
      condition.startDateFieldCode,
      condition.endDateFieldCode,
      ...condition.categories.map((category) => category.fieldCode),
    ].filter(Boolean)
  );

const isCodeObject = (value: unknown): value is { code: string } =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  typeof (value as { code?: unknown }).code === 'string';

const isSelectableInitialValue = (value: unknown): boolean => {
  if (typeof value === 'string') {
    return value.length <= 1024;
  }
  if (!Array.isArray(value) || value.length > 100) {
    return false;
  }
  return value.every((entry) => typeof entry === 'string' || isCodeObject(entry));
};

const canApplyInitialValue = (
  condition: PluginCondition,
  fieldCode: string,
  value: unknown
): boolean => {
  if (fieldCode === condition.startDateFieldCode || fieldCode === condition.endDateFieldCode) {
    return typeof value === 'string' && DATE_VALUE_PATTERN.test(value);
  }

  return isSelectableInitialValue(value);
};

const pushCancelGuardState = (): void => {
  try {
    const currentState =
      typeof history.state === 'object' && history.state !== null && !Array.isArray(history.state)
        ? history.state
        : {};
    history.pushState({ ...currentState, [HISTORY_STATE_KEY]: true }, '', location.href);
  } catch (error) {
    console.warn('[gantt] Failed to install inline create cancel history guard:', error);
  }
};

const postParentMessage = (type: string): void => {
  if (window.parent === window) {
    return;
  }
  window.parent.postMessage({ type }, location.origin);
};

export const isGanttInlineCreatePage = (): boolean =>
  new URLSearchParams(location.search).has(GANTT_INLINE_CREATE_PARAM);

export const buildGanttInlineCreateUrl = (params: {
  condition: PluginCondition;
  categoryPath: CategoryPathEntry[] | null;
}): string => {
  const { condition, categoryPath } = params;
  const today = formatDate(new Date());

  const initialValues: InlineCreateInitialValue[] = [
    { fieldCode: condition.startDateFieldCode, value: today },
    { fieldCode: condition.endDateFieldCode, value: today },
    ...(categoryPath ?? []).map(({ fieldCode, code, fieldType }) => ({
      fieldCode,
      value: buildCategoryFieldValue(code, fieldType).value,
    })),
  ].filter(({ fieldCode }) => Boolean(fieldCode));

  const searchParams = new URLSearchParams({
    [GANTT_INLINE_CREATE_PARAM]: '1',
    [CONDITION_ID_PARAM]: condition.id,
  });
  if (initialValues.length > 0) {
    searchParams.set(INITIAL_VALUES_PARAM, JSON.stringify(initialValues));
  }

  return `${location.pathname}edit?${searchParams.toString()}`;
};

export const installGanttInlineCreateCancelGuard = (): void => {
  if (isCancelGuardInstalled || window.parent === window) {
    return;
  }

  isCancelGuardInstalled = true;
  pushCancelGuardState();

  window.addEventListener('popstate', () => {
    postParentMessage(GANTT_INLINE_CREATE_CANCELLED_MESSAGE);
    pushCancelGuardState();
  });
};

export const applyGanttInlineCreateInitialValues = <TEvent extends CreateShowEvent>(
  event: TEvent
): TEvent => {
  if (!isGanttInlineCreatePage()) {
    return event;
  }

  const condition = getInlineCreateCondition();
  const allowedFieldCodes = condition ? getAllowedInitialValueFieldCodes(condition) : new Set();

  for (const { fieldCode, value } of parseInitialValues()) {
    if (!condition || !allowedFieldCodes.has(fieldCode)) {
      continue;
    }
    if (!canApplyInitialValue(condition, fieldCode, value)) {
      continue;
    }

    const field = event.record[fieldCode];
    if (field) {
      field.value = value;
    }
  }

  installGanttInlineCreateCancelGuard();
  return event;
};

export const postGanttInlineCreateSubmitSuccess = (): void => {
  postParentMessage(GANTT_INLINE_CREATE_SUBMIT_SUCCESS_MESSAGE);
};
