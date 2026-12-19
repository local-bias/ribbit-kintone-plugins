import { parseRecurrenceMeta } from '@/desktop/recurrence';
import { restorePluginConfig } from '@/lib/plugin';
import type { EditMode, PluginCondition } from '@/schema/plugin-config';

/**
 * URL/postMessageベースでkintone標準のレコード追加・編集画面をiframeに埋め込むための共通基盤。
 *
 * このモジュールは親ウィンドウ側(detailed-dialogのURL組み立て)と、iframe内で動作する
 * レコード追加・編集画面側(record-page.ts)の両方からimportされるため、Reactに依存しない。
 */

export const CALENDAR_INLINE_EDIT_PARAM = 'calendar_inline_edit';
export const CALENDAR_INLINE_CREATE_PARAM = 'calendar_inline_create';
export const CALENDAR_INLINE_VIEW_PARAM = 'calendar_inline_view';
const CONDITION_ID_PARAM = 'calendar_inline_create_condition';
const INITIAL_VALUES_PARAM = 'calendar_inline_create_values';
const HISTORY_STATE_KEY = 'calendarInlineCreateCancelGuard';

const MAX_INITIAL_VALUES_PARAM_LENGTH = 8192;
const MAX_FIELD_CODE_LENGTH = 128;
const MAX_TEXT_VALUE_LENGTH = 4096;
const MAX_ALLDAY_OPTION_LENGTH = 256;
/** DATEフィールド(`yyyy-MM-dd`)、DATETIMEフィールド(ISO 8601)の両方を許容する */
const DATE_OR_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}(T[\d:.+-]{5,25}Z?)?$/;

export const INLINE_MESSAGE = {
  editSubmitSuccess: 'ribbit-calendar-edit-submit-success',
  editCancelled: 'ribbit-calendar-edit-cancelled',
  createSubmitSuccess: 'ribbit-calendar-create-submit-success',
  createCancelled: 'ribbit-calendar-create-cancelled',
  /** 詳細表示ダイアログ内で一覧画面へ遷移した(レコードの削除等) */
  viewClosed: 'ribbit-calendar-view-closed',
  /** 詳細表示ダイアログ内でレコードが保存された(ダイアログは閉じず、閉じたときに反映する) */
  viewRecordSaved: 'ribbit-calendar-view-record-saved',
} as const;

export interface InlineInitialValue {
  fieldCode: string;
  value: unknown;
}

interface CreateShowEvent {
  type?: string;
  record: Record<string, { value: unknown }>;
}

interface CreateSubmitEvent {
  error?: string | null;
  record?: Record<string, unknown>;
}

/**
 * モバイル版レコード追加画面のツールバーにあるキャンセルボタンを特定するセレクタ。
 *
 * ボトムシート等のサブモーダル内にあるキャンセルボタン(`.gaia-mobile-v2-bottomsheet-cancel`等)を
 * 誤ってレコード追加のキャンセルとみなさないよう、レコード編集ツールバー固有のクラスに限定する。
 */
const MOBILE_CREATE_CANCEL_BUTTON_SELECTOR = [
  '.gaia-mobile-v2-app-record-edittoolbar-cancel',
  '.gaia-mobile-v2-app-record-cancel',
  '.gaia-mobile-v2-app-record-edittoolbar [data-action="cancel"]',
].join(',');

/** PC版レコード追加画面のキャンセルボタンを特定するセレクタ(保存エラー後の再キャンセル時の状態解除用) */
const DESKTOP_CREATE_CANCEL_BUTTON_SELECTOR = [
  '.gaia-ui-actionmenu-cancel',
  '.gaia-argoui-app-edit-buttoncancel',
].join(',');

const MOBILE_PATH_PATTERN = /^\/k\/(?:guest\/\d+\/)?m\//;

let isCancelGuardInstalled = false;
let isMobileCancelListenerInstalled = false;
let isCreateSubmitting = false;
let cancelGuardHref = '';

const isInlineInitialValue = (value: unknown): value is InlineInitialValue => {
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

const parseInitialValues = (): InlineInitialValue[] => {
  const raw = new URLSearchParams(location.search).get(INITIAL_VALUES_PARAM);
  if (!raw || raw.length > MAX_INITIAL_VALUES_PARAM_LENGTH) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isInlineInitialValue) : [];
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
      condition.calendarEvent.inputTitleField,
      condition.calendarEvent.startField,
      condition.calendarEvent.endField,
      condition.calendarEvent.allDayField,
      condition.calendarEvent.noteField,
      condition.calendarEvent.categoryField,
      condition.calendarEvent.recurrenceField,
    ].filter(Boolean)
  );

const isDateOrDateTimeValue = (value: unknown): value is string =>
  typeof value === 'string' && DATE_OR_DATETIME_PATTERN.test(value);

const isAllDayValue = (value: unknown): value is string[] =>
  Array.isArray(value) &&
  value.length <= 10 &&
  value.every((entry) => typeof entry === 'string' && entry.length <= MAX_ALLDAY_OPTION_LENGTH);

const isTextValue = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= MAX_TEXT_VALUE_LENGTH;

/** 空文字列(繰り返しなし)、または`parseRecurrenceMeta`でround-tripできる値のみ許可する */
const isRecurrenceValue = (value: unknown): value is string =>
  typeof value === 'string' && (value === '' || parseRecurrenceMeta(value) !== null);

const canApplyInitialValue = (
  condition: PluginCondition,
  fieldCode: string,
  value: unknown
): boolean => {
  const { calendarEvent } = condition;
  if (fieldCode === calendarEvent.startField || fieldCode === calendarEvent.endField) {
    return isDateOrDateTimeValue(value);
  }
  if (fieldCode === calendarEvent.allDayField) {
    return isAllDayValue(value);
  }
  if (fieldCode === calendarEvent.recurrenceField) {
    return isRecurrenceValue(value);
  }
  return isTextValue(value);
};

const pushCancelGuardState = (): void => {
  try {
    cancelGuardHref = location.href;
    const currentState =
      typeof history.state === 'object' && history.state !== null && !Array.isArray(history.state)
        ? history.state
        : {};
    history.pushState({ ...currentState, [HISTORY_STATE_KEY]: true }, '', location.href);
  } catch (error) {
    console.warn('[calendar] 詳細編集のキャンセル検知用履歴の設定に失敗しました', error);
  }
};

const getClosestElement = (target: EventTarget | null): Pick<Element, 'closest'> | null => {
  if (typeof target !== 'object' || target === null) {
    return null;
  }
  if ('closest' in target && typeof (target as { closest?: unknown }).closest === 'function') {
    return target as Pick<Element, 'closest'>;
  }
  const parentElement =
    'parentElement' in target ? (target as { parentElement?: unknown }).parentElement : null;
  if (
    typeof parentElement === 'object' &&
    parentElement !== null &&
    'closest' in parentElement &&
    typeof (parentElement as { closest?: unknown }).closest === 'function'
  ) {
    return parentElement as Pick<Element, 'closest'>;
  }
  return null;
};

const isMatchingTarget = (target: EventTarget | null, selector: string): boolean => {
  const element = getClosestElement(target);
  return element ? element.closest(selector) !== null : false;
};

/** 履歴の`state`にキャンセル検知用のガードマーカーが含まれているかどうか */
export const isCancelGuardHistoryState = (state: unknown): boolean =>
  typeof state === 'object' &&
  state !== null &&
  !Array.isArray(state) &&
  (state as Record<string, unknown>)[HISTORY_STATE_KEY] === true;

/**
 * `popstate`イベントを「新規作成のキャンセル(PC版キャンセルボタンの`history.back()`)」と
 * みなしてダイアログを閉じるべきかどうかを判定します。
 *
 * 保存送信中(`isSubmitting`)、kintone内部が積んだ履歴からガード状態へ戻っただけの遷移
 * (`isCancelGuardHistoryState`)、およびハッシュ遷移等でURL自体が変わっている場合は
 * キャンセルとみなさず、保存処理の中断を防ぎます。
 */
export const shouldTreatPopStateAsCreateCancel = (params: {
  isSubmitting: boolean;
  historyState: unknown;
  currentHref: string;
  guardHref: string;
}): boolean => {
  if (params.isSubmitting) {
    return false;
  }
  if (isCancelGuardHistoryState(params.historyState)) {
    return false;
  }
  return params.currentHref === params.guardHref;
};

/** モバイル版のレコード追加画面かどうかを判定します */
export const isMobileCreateContext = (eventType?: string): boolean => {
  if (eventType) {
    return eventType.startsWith('mobile.');
  }
  if (MOBILE_PATH_PATTERN.test(location.pathname)) {
    return true;
  }
  return (
    typeof kintone !== 'undefined' &&
    kintone.app?.getId() === null &&
    kintone.mobile?.app?.getId() != null
  );
};

/** クリック対象がモバイル版レコード追加画面のツールバーにあるキャンセルボタンかどうか */
export const isMobileCreateCancelTarget = (target: EventTarget | null): boolean =>
  isMatchingTarget(target, MOBILE_CREATE_CANCEL_BUTTON_SELECTOR);

const hasFieldError = (field: unknown): boolean => {
  if (typeof field !== 'object' || field === null) {
    return false;
  }
  if ('error' in field && (field as { error?: unknown }).error) {
    return true;
  }
  // サブテーブル(`SUBTABLE`)は各行の`value`配下にフィールドを持つ
  if ('value' in field && Array.isArray((field as { value?: unknown }).value)) {
    return (field as { value: unknown[] }).value.some((row) => {
      if (typeof row !== 'object' || row === null || !('value' in row)) {
        return false;
      }
      const rowFields = (row as { value?: unknown }).value;
      if (typeof rowFields !== 'object' || rowFields === null) {
        return false;
      }
      return Object.values(rowFields).some(hasFieldError);
    });
  }
  return false;
};

/** `create.submit`イベントにバリデーションエラーが設定されているかどうか */
export const hasCreateValidationError = (event: CreateSubmitEvent): boolean => {
  if (event.error) {
    return true;
  }
  if (!event.record) {
    return false;
  }
  return Object.values(event.record).some(hasFieldError);
};

/** レコード作成の保存処理が開始されたことを記録します(バリデーションエラー時は記録しない) */
export const markInlineCreateSubmitting = (event?: CreateSubmitEvent): void => {
  if (event && hasCreateValidationError(event)) {
    return;
  }
  isCreateSubmitting = true;
};

const clearInlineCreateSubmitting = (): void => {
  isCreateSubmitting = false;
};

const postParentMessage = (type: string, recordId?: string, appId?: string): void => {
  if (window.parent === window) {
    return;
  }
  window.parent.postMessage({ type, recordId, appId }, location.origin);
};

/** モバイル版の画面URLの組み立てに必要な`kintone.buildPageUrl`が使える環境かどうか */
export const canBuildMobilePageUrl = (): boolean =>
  typeof kintone !== 'undefined' && typeof kintone.buildPageUrl === 'function';

/**
 * 予定の追加・編集にkintone標準のレコード追加・編集画面を使う編集モードかどうか。
 * 詳細表示(`detailView`)も、予定の追加・編集は詳細編集と同じ画面で行う。
 */
export const usesKintoneRecordScreen = (editMode: EditMode | undefined): boolean =>
  editMode === 'detailed' || editMode === 'detailView';

interface EditModeEnvironment {
  editMode: EditMode | undefined;
  isMobile: boolean;
  canBuildMobilePageUrl: boolean;
}

/** kintone標準画面のiframeダイアログを開ける環境かどうか(`shouldUseDetailedEditMode`を参照) */
const canOpenKintoneScreenInDialog = (params: EditModeEnvironment): boolean =>
  !params.isMobile || params.canBuildMobilePageUrl;

/**
 * 予定の追加・編集に、詳細編集(kintone標準画面のiframeダイアログ)を使用するかどうかを判定します。
 *
 * モバイル版のレコード画面URLはPC版と形式が異なる(PC版の`show#record=...`をそのまま開くと
 * レコードIDが渡らず、kintoneがCB_VA01エラーを表示する)ため、モバイルでは
 * `kintone.buildPageUrl`でモバイル版のURLを組み立てます。`kintone.buildPageUrl`が
 * 使えない(提供前の)環境では、設定に関わらず簡易編集(プラグイン独自ダイアログ)へ
 * フォールバックします。
 */
export const shouldUseDetailedEditMode = (params: EditModeEnvironment): boolean =>
  usesKintoneRecordScreen(params.editMode) && canOpenKintoneScreenInDialog(params);

/**
 * 予定のクリック時に、詳細表示(kintone標準のレコード詳細画面のiframeダイアログ)を使用するか
 * どうかを判定します。詳細編集と同様、使えない環境では簡易編集へフォールバックします。
 */
export const shouldUseDetailViewMode = (params: EditModeEnvironment): boolean =>
  params.editMode === 'detailView' && canOpenKintoneScreenInDialog(params);

/** kintoneのレコードIDとして妥当な値(正の整数の文字列)かどうか。postMessageで受け取った値の検証用 */
export const isValidRecordId = (value: unknown): value is string =>
  typeof value === 'string' && /^[1-9]\d{0,18}$/.test(value);

export const isInlineEditPage = (): boolean =>
  new URLSearchParams(location.search).has(CALENDAR_INLINE_EDIT_PARAM);

export const isInlineCreatePage = (): boolean =>
  new URLSearchParams(location.search).has(CALENDAR_INLINE_CREATE_PARAM);

export const isInlineViewPage = (): boolean =>
  new URLSearchParams(location.search).has(CALENDAR_INLINE_VIEW_PARAM);

/**
 * 詳細編集ダイアログのiframeに付与する`name`属性。
 *
 * iframe内でページの再読み込みを伴う画面遷移が起きると(モバイル版で起こり得る)、遷移後の
 * URLからは判定用のクエリパラメータが失われる。iframeの`name`(=iframe内の`window.name`)は
 * 同一origin内の遷移では保持されるため、遷移後もダイアログ内であることを判定できる。
 */
export const INLINE_FRAME_NAME = {
  edit: 'ribbit-calendar-inline-edit',
  create: 'ribbit-calendar-inline-create',
  view: 'ribbit-calendar-inline-view',
} as const;

const getWindowName = (): string => (typeof window !== 'undefined' ? window.name : '');

/** 詳細編集ダイアログの「編集」iframe内かどうか(画面遷移後も判定できる) */
export const isInlineEditFrame = (): boolean =>
  isInlineEditPage() || getWindowName() === INLINE_FRAME_NAME.edit;

/** 詳細編集ダイアログの「追加」iframe内かどうか(画面遷移後も判定できる) */
export const isInlineCreateFrame = (): boolean =>
  isInlineCreatePage() || getWindowName() === INLINE_FRAME_NAME.create;

/** 詳細表示ダイアログのiframe内かどうか(画面遷移後も判定できる) */
export const isInlineViewFrame = (): boolean =>
  isInlineViewPage() || getWindowName() === INLINE_FRAME_NAME.view;

/**
 * 編集iframe内で詳細(閲覧)画面が表示されたとき、それを「編集のキャンセル」とみなすかどうか。
 *
 * - 編集画面が表示された後の詳細画面 → キャンセル(または保存後の遷移)
 * - 判定用パラメータ付きの最初のURLから別のページへ遷移した後の詳細画面 → 編集画面を離れた
 * - 最初のURLのまま、編集画面より先に表示された詳細画面 → 編集画面を開く途中のため無視する
 */
export const shouldTreatDetailShowAsEditCancel = (params: {
  hasShownEditScreen: boolean;
  isOnInitialInlineUrl: boolean;
}): boolean => params.hasShownEditScreen || !params.isOnInitialInlineUrl;

export const buildInlineEditUrl = (recordId: string): string =>
  `${location.pathname}show?${CALENDAR_INLINE_EDIT_PARAM}=1#record=${encodeURIComponent(recordId)}&mode=edit`;

export const buildInlineViewUrl = (recordId: string): string =>
  `${location.pathname}show?${CALENDAR_INLINE_VIEW_PARAM}=1#record=${encodeURIComponent(recordId)}`;

/**
 * `kintone.buildPageUrl`で組み立てたモバイル版の画面URLに、iframe内での判定用パラメータを
 * 追加します。iframeからのpostMessageは同一originのみ受け付けるため、異なるoriginのURLが
 * 返された場合はエラーとします。
 */
const buildMobilePageUrl = async (
  page: 'APP_CREATE_MOBILE' | 'APP_EDIT_MOBILE' | 'APP_DETAIL_MOBILE',
  params: kintone.BuildPageUrlAppParams,
  searchParams: URLSearchParams
): Promise<string> => {
  const buildPageUrl = typeof kintone !== 'undefined' ? kintone.buildPageUrl : undefined;
  if (typeof buildPageUrl !== 'function') {
    throw new Error('kintone.buildPageUrl is not available in this environment');
  }
  const url = new URL(await buildPageUrl(page, params), location.origin);
  if (url.origin !== location.origin) {
    throw new Error(`Unexpected origin for the mobile record page: ${url.origin}`);
  }
  for (const [key, value] of searchParams) {
    url.searchParams.set(key, value);
  }
  return url.href;
};

export const buildMobileInlineEditUrl = (params: {
  appId: string;
  recordId: string;
}): Promise<string> =>
  buildMobilePageUrl(
    'APP_EDIT_MOBILE',
    params,
    new URLSearchParams({ [CALENDAR_INLINE_EDIT_PARAM]: '1' })
  );

export const buildMobileInlineViewUrl = (params: {
  appId: string;
  recordId: string;
}): Promise<string> =>
  buildMobilePageUrl(
    'APP_DETAIL_MOBILE',
    params,
    new URLSearchParams({ [CALENDAR_INLINE_VIEW_PARAM]: '1' })
  );

const buildInlineCreateSearchParams = (params: {
  condition: PluginCondition;
  initialValues: InlineInitialValue[];
}): URLSearchParams => {
  const { condition, initialValues } = params;

  const searchParams = new URLSearchParams({
    [CALENDAR_INLINE_CREATE_PARAM]: '1',
    [CONDITION_ID_PARAM]: condition.id,
  });

  let values = initialValues;
  let serialized = JSON.stringify(values);
  if (serialized.length > MAX_INITIAL_VALUES_PARAM_LENGTH) {
    // URL長の上限を超える場合は、長くなりがちな備考フィールドから優先的に落とす
    values = values.filter(({ fieldCode }) => fieldCode !== condition.calendarEvent.noteField);
    serialized = JSON.stringify(values);
  }
  if (values.length > 0 && serialized.length <= MAX_INITIAL_VALUES_PARAM_LENGTH) {
    searchParams.set(INITIAL_VALUES_PARAM, serialized);
  }

  return searchParams;
};

export const buildInlineCreateUrl = (params: {
  condition: PluginCondition;
  initialValues: InlineInitialValue[];
}): string => `${location.pathname}edit?${buildInlineCreateSearchParams(params).toString()}`;

export const buildMobileInlineCreateUrl = (params: {
  appId: string;
  condition: PluginCondition;
  initialValues: InlineInitialValue[];
}): Promise<string> =>
  buildMobilePageUrl(
    'APP_CREATE_MOBILE',
    { appId: params.appId },
    buildInlineCreateSearchParams(params)
  );

/**
 * PC版のレコード追加画面で「キャンセル」ボタンが`history.back()`を呼ぶ挙動を検知し、
 * 親ウィンドウの履歴へ波及させずにダイアログを閉じるための履歴ガードを設置します。
 */
export const installInlineCreateCancelGuard = (): void => {
  if (isCancelGuardInstalled || window.parent === window) {
    return;
  }
  isCancelGuardInstalled = true;
  pushCancelGuardState();

  // 保存エラー等で`submit.success`が発火せず画面に留まった後でもキャンセルできるよう、
  // ユーザーによる再入力やキャンセルボタン押下で保存中フラグを解除する
  window.addEventListener('input', clearInlineCreateSubmitting, true);
  window.addEventListener('change', clearInlineCreateSubmitting, true);
  window.addEventListener(
    'click',
    (event) => {
      if (isMatchingTarget(event.target, DESKTOP_CREATE_CANCEL_BUTTON_SELECTOR)) {
        clearInlineCreateSubmitting();
      }
    },
    true
  );

  window.addEventListener('popstate', (event) => {
    const isBackToPreGuard =
      !isCancelGuardHistoryState(event.state) && location.href === cancelGuardHref;
    if (
      !shouldTreatPopStateAsCreateCancel({
        isSubmitting: isCreateSubmitting,
        historyState: event.state,
        currentHref: location.href,
        guardHref: cancelGuardHref,
      })
    ) {
      // 保存送信中にガードを越えて戻った場合はキャンセルを送らないが、後続の操作で
      // 親ウィンドウの履歴が戻ってしまわないようガード履歴だけは復元しておく
      if (isCreateSubmitting && isBackToPreGuard) {
        pushCancelGuardState();
      }
      return;
    }
    postParentMessage(INLINE_MESSAGE.createCancelled);
    pushCancelGuardState();
  });
};

/**
 * モバイル版のレコード追加画面向けのキャンセル検知リスナーを設置します。
 *
 * モバイル版(`gaia-mobile-v2`)では独自の履歴/画面遷移管理と`history.pushState`・`popstate`
 * ガードが競合し、保存ボタン押下時に保存完了前にダイアログが閉じてレコードが保存されない
 * 原因となるため、`history.pushState`は行わずツールバーのキャンセルボタン押下と
 * 一覧画面への遷移(`mobile.app.record.index.show`)でキャンセルを検知する。
 */
export const installMobileInlineCreateCancelListener = (): void => {
  if (isMobileCancelListenerInstalled || window.parent === window) {
    return;
  }
  isMobileCancelListenerInstalled = true;

  window.addEventListener(
    'click',
    (event) => {
      if (!isMobileCreateCancelTarget(event.target)) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      postParentMessage(INLINE_MESSAGE.createCancelled);
    },
    true
  );
};

export const applyInlineCreateInitialValues = <TEvent extends CreateShowEvent>(
  event: TEvent
): TEvent => {
  if (!isInlineCreatePage()) {
    return event;
  }

  clearInlineCreateSubmitting();

  const condition = getInlineCreateCondition();
  const allowedFieldCodes = condition
    ? getAllowedInitialValueFieldCodes(condition)
    : new Set<string>();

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

  if (isMobileCreateContext(event.type)) {
    installMobileInlineCreateCancelListener();
  } else {
    installInlineCreateCancelGuard();
  }
  return event;
};

export const postInlineEditSubmitSuccess = (recordId: string): void =>
  postParentMessage(INLINE_MESSAGE.editSubmitSuccess, recordId);

export const postInlineEditCancelled = (): void => postParentMessage(INLINE_MESSAGE.editCancelled);

export const postInlineCreateSubmitSuccess = (recordId: string): void =>
  postParentMessage(INLINE_MESSAGE.createSubmitSuccess, recordId);

export const postInlineCreateCancelled = (): void =>
  postParentMessage(INLINE_MESSAGE.createCancelled);

export const postInlineViewClosed = (): void => postParentMessage(INLINE_MESSAGE.viewClosed);

/** iframe内では別のアプリへ遷移できるため、保存したレコードのアプリIDも併せて伝える */
export const postInlineViewRecordSaved = (params: { recordId: string; appId: string }): void =>
  postParentMessage(INLINE_MESSAGE.viewRecordSaved, params.recordId, params.appId);
