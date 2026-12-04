/**
 * プラグイン間・外部スクリプト連携 API を安全に公開・購読するための共通基盤。
 *
 * - `Symbol.for` による同一 Window 上の二重ロード・重複登録ガード
 * - `Object.freeze` + `Object.defineProperty({ writable: false })` による改ざん保護
 * - `AbortController` によるイベントリスナーの一括解除 (`unregister`)
 * - `cancelable: true` + `event.preventDefault()` による Web 標準の受理通知
 * - `:ready` イベントによるプラグイン読み込み順序への対応
 */

const EVENT_PREFIX = 'ribbit-kintone-plugin';

export type PluginIntegrationTarget = Pick<
  EventTarget,
  'addEventListener' | 'removeEventListener' | 'dispatchEvent'
>;

type InternalIntegrationTarget = PluginIntegrationTarget & Record<PropertyKey, unknown>;

export type PluginIntegrationApiBase = Readonly<{
  version: number;
}>;

export type PluginIntegrationReadyEventDetail<TApi extends PluginIntegrationApiBase> = Readonly<{
  version: TApi['version'];
  api: Readonly<TApi>;
}>;

export type PluginIntegrationHandle<TApi extends PluginIntegrationApiBase> = Readonly<{
  api: Readonly<TApi>;
  unregister: () => void;
}>;

export type PluginIntegrationEventHandler = (detail: unknown, event: Event) => boolean;

export type RegisterPluginIntegrationOptions<TApi extends PluginIntegrationApiBase> = {
  /** プラグイン固有キー（例: `'attachment-preview'`, `'zip-preview'`） */
  pluginKey: string;
  /** グローバル公開するプロパティ名（例: `'ribbitKintoneAttachmentPreview'`） */
  globalKey: string;
  /** 公開する API オブジェクト（内部で `Object.freeze` されます） */
  api: TApi;
  /**
   * `ribbit-kintone-plugin-${pluginKey}:${action}` として登録する CustomEvent ハンドラ群。
   * ハンドラが `true` を返した場合のみ `event.preventDefault()` を呼びます。
   */
  events?: Record<string, PluginIntegrationEventHandler>;
  /** 登録先オブジェクト（既定: `window`） */
  targetWindow?: PluginIntegrationTarget;
  /** 開発時の警告ログ出力有無 */
  debug?: boolean;
};

export type SubscribePluginIntegrationOptions<TApi extends PluginIntegrationApiBase> = {
  pluginKey: string;
  globalKey: string;
  onReady: (api: Readonly<TApi>) => void;
  targetWindow?: PluginIntegrationTarget;
};

export type DispatchPluginIntegrationEventOptions = {
  pluginKey: string;
  action: string;
  detail?: unknown;
  targetWindow?: PluginIntegrationTarget;
};

/** kintone 添付ファイルを対象とする連携 API 共通の入力パラメータ */
export type KintoneFileIntegrationParams = {
  /** 必須: kintone のファイルキー */
  fileKey: string;
  /** 必須: ファイル名 */
  fileName: string;
  /** 任意: MIME タイプ */
  contentType?: string;
};

/** kintone 添付ファイルの対応可否等を問い合わせる際の共通パラメータ */
export type KintoneFileTargetParams = {
  /** 必須: ファイル名 */
  fileName: string;
  /** 任意: MIME タイプ */
  contentType?: string;
};

const UNSAFE_FILE_KEY_PATTERN = /[\s&#?/\\]/;

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function resolveTarget(targetWindow?: PluginIntegrationTarget): InternalIntegrationTarget {
  const target = targetWindow ?? (typeof window !== 'undefined' ? window : undefined);
  if (!target) {
    throw new Error('[@repo/plugin] targetWindow を解決できませんでした');
  }
  return target as InternalIntegrationTarget;
}

function getHandleSymbol(pluginKey: string): symbol {
  return Symbol.for(`${EVENT_PREFIX}-${pluginKey}:integration`);
}

/**
 * プラグイン連携用の標準 CustomEvent 名を組み立てます。
 * 例: `getPluginIntegrationEventName('zip-preview', 'open')` -> `'ribbit-kintone-plugin-zip-preview:open'`
 */
export function getPluginIntegrationEventName<TKey extends string, TAction extends string>(
  pluginKey: TKey,
  action: TAction
): `${typeof EVENT_PREFIX}-${TKey}:${TAction}` {
  return `${EVENT_PREFIX}-${pluginKey}:${action}`;
}

/**
 * `fileKey` が空でなく、URL クエリや制御文字を含まない安全な文字列かを検証します。
 */
export function isSafeKintoneFileKey(value: unknown): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  if (value.length === 0 || value.trim() !== value) {
    return false;
  }
  if (UNSAFE_FILE_KEY_PATTERN.test(value) || hasControlChar(value)) {
    return false;
  }
  return true;
}

/**
 * 外部入力を `KintoneFileIntegrationParams` に正規化・検証します。
 * 不正な入力の場合は `null` を返します。
 */
export function normalizeKintoneFileParams(input: unknown): KintoneFileIntegrationParams | null {
  if (!isPlainObject(input)) {
    return null;
  }

  const { fileKey, fileName, contentType } = input;
  if (!isSafeKintoneFileKey(fileKey)) {
    return null;
  }
  if (typeof fileName !== 'string') {
    return null;
  }
  const trimmedFileName = fileName.trim();
  if (!trimmedFileName) {
    return null;
  }

  if (contentType !== undefined && typeof contentType !== 'string') {
    return null;
  }
  const normalizedContentType =
    typeof contentType === 'string' && contentType.trim().length > 0
      ? contentType.trim()
      : undefined;

  return {
    fileKey,
    fileName: trimmedFileName,
    ...(normalizedContentType !== undefined ? { contentType: normalizedContentType } : {}),
  };
}

/**
 * 外部入力を `KintoneFileTargetParams` に正規化・検証します。
 * 不正な入力の場合は `null` を返します。
 */
export function normalizeKintoneFileTargetParams(input: unknown): KintoneFileTargetParams | null {
  if (!isPlainObject(input)) {
    return null;
  }

  const { fileName, contentType } = input;
  if (typeof fileName !== 'string') {
    return null;
  }
  const trimmedFileName = fileName.trim();
  if (!trimmedFileName) {
    return null;
  }

  if (contentType !== undefined && typeof contentType !== 'string') {
    return null;
  }
  const normalizedContentType =
    typeof contentType === 'string' && contentType.trim().length > 0
      ? contentType.trim()
      : undefined;

  return {
    fileName: trimmedFileName,
    ...(normalizedContentType !== undefined ? { contentType: normalizedContentType } : {}),
  };
}

/**
 * 外部連携 API をグローバルオブジェクトおよび CustomEvent リスナーとして登録します。
 */
export function registerPluginIntegration<TApi extends PluginIntegrationApiBase>(
  options: RegisterPluginIntegrationOptions<TApi>
): PluginIntegrationHandle<TApi> {
  const { pluginKey, globalKey, api, events = {}, targetWindow, debug = false } = options;

  if (!pluginKey.trim()) {
    throw new Error('[@repo/plugin] pluginKey は空にできません');
  }
  if (!globalKey.trim()) {
    throw new Error('[@repo/plugin] globalKey は空にできません');
  }

  const target = resolveTarget(targetWindow);
  const handleSymbol = getHandleSymbol(pluginKey);

  const existing = target[handleSymbol] as PluginIntegrationHandle<TApi> | undefined;
  if (existing) {
    if (debug) {
      console.warn(`[${pluginKey}] Integration is already registered on this window.`);
    }
    return existing;
  }

  const frozenApi = Object.freeze({ ...api }) as Readonly<TApi>;
  const abortController = new AbortController();

  Object.defineProperty(target, globalKey, {
    value: frozenApi,
    writable: false,
    enumerable: true,
    configurable: true,
  });

  for (const [action, handler] of Object.entries(events)) {
    const eventName = getPluginIntegrationEventName(pluginKey, action);
    target.addEventListener(
      eventName,
      (event) => {
        const detail = 'detail' in event ? (event as CustomEvent).detail : undefined;
        if (handler(detail, event)) {
          event.preventDefault();
        }
      },
      { signal: abortController.signal }
    );
  }

  const unregister = () => {
    abortController.abort();
    if (target[handleSymbol] === handle) {
      delete target[handleSymbol];
    }
    if (target[globalKey] === frozenApi) {
      delete target[globalKey];
    }
  };

  const handle: PluginIntegrationHandle<TApi> = Object.freeze({
    api: frozenApi,
    unregister,
  });

  Object.defineProperty(target, handleSymbol, {
    value: handle,
    writable: false,
    enumerable: false,
    configurable: true,
  });

  target.dispatchEvent(
    new CustomEvent<PluginIntegrationReadyEventDetail<TApi>>(
      getPluginIntegrationEventName(pluginKey, 'ready'),
      {
        detail: Object.freeze({
          version: frozenApi.version,
          api: frozenApi,
        }),
      }
    )
  );

  return handle;
}

function isPluginIntegrationApi<TApi extends PluginIntegrationApiBase>(
  value: unknown
): value is Readonly<TApi> {
  return isPlainObject(value) && typeof value.version === 'number';
}

/**
 * 登録済みの外部連携 API を取得します。未登録の場合は `undefined` を返します。
 */
export function getPluginIntegrationApi<TApi extends PluginIntegrationApiBase>(
  globalKey: string,
  targetWindow?: PluginIntegrationTarget
): Readonly<TApi> | undefined {
  const target = resolveTarget(targetWindow);
  const value = target[globalKey];
  if (!isPluginIntegrationApi<TApi>(value)) {
    return undefined;
  }
  return value;
}

/**
 * 外部連携 API が利用可能になったタイミングで `onReady` を 1 回呼び出します。
 * 既に登録済みの場合は同期的に呼び出し、未登録の場合は `:ready` イベントを購読します。
 */
export function subscribePluginIntegration<TApi extends PluginIntegrationApiBase>(
  options: SubscribePluginIntegrationOptions<TApi>
): () => void {
  const { pluginKey, globalKey, onReady, targetWindow } = options;
  const target = resolveTarget(targetWindow);

  const existing = getPluginIntegrationApi<TApi>(globalKey, target);
  if (existing) {
    onReady(existing);
    return () => {};
  }

  const abortController = new AbortController();
  const readyEventName = getPluginIntegrationEventName(pluginKey, 'ready');

  target.addEventListener(
    readyEventName,
    (event) => {
      const detail = 'detail' in event ? (event as CustomEvent).detail : undefined;
      const fromEvent =
        isPlainObject(detail) && isPluginIntegrationApi<TApi>(detail.api) ? detail.api : undefined;
      const resolved = fromEvent ?? getPluginIntegrationApi<TApi>(globalKey, target);
      if (resolved) {
        abortController.abort();
        onReady(resolved);
      }
    },
    { signal: abortController.signal }
  );

  return () => {
    abortController.abort();
  };
}

/**
 * `cancelable: true` でプラグイン連携用の CustomEvent を発火し、
 * 提供側が要求を受理したか（`event.defaultPrevented`）を返します。
 */
export function dispatchPluginIntegrationEvent(
  options: DispatchPluginIntegrationEventOptions
): boolean {
  const { pluginKey, action, detail, targetWindow } = options;
  const target = resolveTarget(targetWindow);
  const event = new CustomEvent(getPluginIntegrationEventName(pluginKey, action), {
    cancelable: true,
    detail,
  });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}
