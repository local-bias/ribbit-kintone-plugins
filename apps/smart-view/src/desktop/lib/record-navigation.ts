import { css } from '@emotion/css';
import { isMobile } from '@konomi-app/kintone-utilities';
import { nanoid } from 'nanoid';
import { LOCAL_STORAGE_KEY } from '@/lib/constants';
import type { PluginCondition } from '@/schema/plugin-config';

const RECORD_NAVIGATION_URL_PARAM = 'sv_nav';
const RECORD_NAVIGATION_TTL_MS = 30 * 60 * 1000;
const RECORD_NAVIGATION_CLEANUP_BATCH_SIZE = 20;
const RECORD_NAVIGATION_CLEANUP_TIMEOUT_MS = 10_000;
const RECORD_NAVIGATION_STORAGE_KEY_PREFIX = `${LOCAL_STORAGE_KEY}-record-navigation-`;
const RECORD_NAVIGATION_ELEMENT_ID = 'ribbit-smart-view-record-navigation';
const RECORD_NAVIGATION_BREADCRUMB_MARKER = 'ribbitSmartViewBreadcrumb';
const STANDARD_RECORD_NAVIGATION_CONTAINER_SELECTOR = '.gaia-argoui-app-pager';
const BREADCRUMB_PATH_SELECTOR =
  '.gaia-argoui-breadcrumb-appbreadcrumbpath, .gaia-argoui-app-breadcrumb-path';

type CleanupDeadline = {
  didTimeout: boolean;
  timeRemaining: () => number;
};

export type StoredRecordNavigationContext = {
  appId: string;
  viewId: string;
  queryString: string;
  recordIds: string[];
  expiresAt: number;
  /**
   * 一覧ビュー側で URL に保持していた `sv_*` 由来の検索パラメータ。
   * パンくずリストの「一覧」リンクから検索条件を維持したまま戻れるようにするために保存する。
   */
  listSearchParams?: Record<string, string>;
};

type SaveRecordNavigationContextParams = {
  appId: string;
  contextId: string;
  condition: PluginCondition;
  queryString: string;
  recordIds: string[];
  listSearchParams?: Record<string, string>;
};

type BuildRecordDetailHrefParams = {
  recordId: string;
  viewId: string;
  queryString?: string;
  contextId?: string;
};

type RecordDetailShowEvent = {
  record: {
    $id?: {
      value?: string | number;
    };
  };
};

const recordNavigationClassName = css`
  display: inline-flex;
  align-items: center;
  margin: 0 8px;
  vertical-align: middle;

  [data-ribbit-record-navigation-button] {
    box-sizing: border-box;
    width: 48px;
    height: 48px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #3498db;
    font-family: Arial, sans-serif;
    font-size: 24px;
    font-weight: 700;
    line-height: 1;
    text-decoration: none;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  [data-ribbit-record-navigation-button]:first-child {
    border-radius: 3px 0 0 3px;
  }

  [data-ribbit-record-navigation-button]:last-child {
    margin-left: -1px;
    border-radius: 0 3px 3px 0;
  }

  a[data-ribbit-record-navigation-button]:hover {
    background: #edf6fb;
    color: #217dbb;
  }

  [data-ribbit-record-navigation-disabled='true'] {
    color: #c8d0d3;
    cursor: default;
  }
`;

const STANDARD_RECORD_NAVIGATION_SELECTORS = [
  '[title="前のレコード"]',
  '[title="次のレコード"]',
  '[aria-label="前のレコード"]',
  '[aria-label="次のレコード"]',
  '[title="Previous record"]',
  '[title="Next record"]',
  '[aria-label="Previous record"]',
  '[aria-label="Next record"]',
  '.gaia-argoui-app-record-pager-prev',
  '.gaia-argoui-app-record-pager-next',
  '.gaia-argoui-app-record-pager-previous',
  '.gaia-argoui-app-show-pager-prev',
  '.gaia-argoui-app-show-pager-next',
  '.gaia-argoui-app-show-previous',
  '.gaia-argoui-app-show-next',
  '.gaia-argoui-app-detail-previous',
  '.gaia-argoui-app-detail-next',
  '.gaia-mobile-v2-app-record-show-pager-prev-link',
  '.gaia-mobile-v2-app-record-show-pager-next-link',
].join(',');

const getStorageKey = (contextId: string) => `${RECORD_NAVIGATION_STORAGE_KEY_PREFIX}${contextId}`;

let cleanupScheduled = false;
let cleanupNextIndex = -1;

let activeRecordNavigationContextId: string | null = null;

/**
 * 現在の一覧ビュー単位で共有する contextId を返す。
 * - すべての詳細リンクが同じ ID を共有することで `nanoid` の呼び出しを 1 回に抑え、
 *   `localStorage` のエントリ数も常に 1 件に収束する。
 * - クリック時には同じ key に `recordIds` を上書き保存するだけになる。
 */
export const getActiveRecordNavigationContextId = () => {
  if (!activeRecordNavigationContextId) {
    activeRecordNavigationContextId = nanoid(12);
  }
  return activeRecordNavigationContextId;
};

/**
 * 一覧ビュー切替時など、`contextId` を新しいセッション扱いにしたい場合に呼ぶ。
 * 現状は `app.record.index.show` で都度リセットする想定。
 */
export const resetActiveRecordNavigationContextId = () => {
  activeRecordNavigationContextId = null;
};

const isStoredRecordNavigationContext = (
  value: unknown
): value is StoredRecordNavigationContext => {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const context = value as Partial<StoredRecordNavigationContext>;
  if (
    typeof context.appId !== 'string' ||
    typeof context.viewId !== 'string' ||
    typeof context.queryString !== 'string' ||
    typeof context.expiresAt !== 'number' ||
    !Array.isArray(context.recordIds) ||
    !context.recordIds.every((recordId) => typeof recordId === 'string')
  ) {
    return false;
  }
  if (context.listSearchParams !== undefined) {
    if (typeof context.listSearchParams !== 'object' || context.listSearchParams === null) {
      return false;
    }
    if (!Object.values(context.listSearchParams).every((value) => typeof value === 'string')) {
      return false;
    }
  }
  return true;
};

const getStoredRecordNavigationExpiresAt = (value: unknown) => {
  if (!value || typeof value !== 'object') {
    return null;
  }
  const { expiresAt } = value as Partial<StoredRecordNavigationContext>;
  return typeof expiresAt === 'number' ? expiresAt : null;
};

const scheduleIdleTask = (callback: (deadline: CleanupDeadline) => void) => {
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(callback, { timeout: RECORD_NAVIGATION_CLEANUP_TIMEOUT_MS });
    return;
  }
  window.setTimeout(() => callback({ didTimeout: true, timeRemaining: () => 0 }), 3000);
};

const cleanupExpiredRecordNavigationContexts = (deadline: CleanupDeadline) => {
  const now = Date.now();
  let processed = 0;

  try {
    while (cleanupNextIndex >= 0) {
      if (processed >= RECORD_NAVIGATION_CLEANUP_BATCH_SIZE && deadline.timeRemaining() <= 4) {
        break;
      }

      const key = localStorage.key(cleanupNextIndex);
      cleanupNextIndex--;
      processed++;

      if (!key?.startsWith(RECORD_NAVIGATION_STORAGE_KEY_PREFIX)) {
        continue;
      }

      try {
        const raw = localStorage.getItem(key);
        const parsed = raw ? JSON.parse(raw) : null;
        const expiresAt = getStoredRecordNavigationExpiresAt(parsed);
        if (expiresAt === null || expiresAt <= now) {
          localStorage.removeItem(key);
        }
      } catch {
        localStorage.removeItem(key);
      }
    }
  } catch {
    cleanupNextIndex = -1;
  }

  if (cleanupNextIndex >= 0) {
    scheduleIdleTask(cleanupExpiredRecordNavigationContexts);
    return;
  }

  cleanupScheduled = false;
};

const restoreRecordNavigationContext = (
  contextId: string
): StoredRecordNavigationContext | null => {
  try {
    const key = getStorageKey(contextId);
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : null;
    if (!isStoredRecordNavigationContext(parsed)) {
      localStorage.removeItem(key);
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const getKintoneUrlParams = () => {
  const hashParams = new URLSearchParams(
    location.hash.startsWith('#') ? location.hash.slice(1) : ''
  );
  const searchParams = new URLSearchParams(location.search);
  return { hashParams, searchParams };
};

const getRecordNavigationContextIdFromLocation = () => {
  const { hashParams, searchParams } = getKintoneUrlParams();
  return (
    hashParams.get(RECORD_NAVIGATION_URL_PARAM) ?? searchParams.get(RECORD_NAVIGATION_URL_PARAM)
  );
};

const getRecordIdFromLocation = () => {
  const { hashParams, searchParams } = getKintoneUrlParams();
  return hashParams.get('record') ?? searchParams.get('record');
};

const getRecordDetailPath = () => {
  const pathname = location.pathname.replace(/\/+$/, '');
  return pathname.endsWith('/show') ? pathname : `${pathname}/show`;
};

const getStandardRecordNavigationElements = () => {
  const elements = Array.from(
    document.querySelectorAll<HTMLElement>(STANDARD_RECORD_NAVIGATION_SELECTORS)
  );
  const labeledElements = Array.from(document.querySelectorAll<HTMLElement>('a,button')).filter(
    (element) => {
      if (element.closest(`#${RECORD_NAVIGATION_ELEMENT_ID}`)) {
        return false;
      }
      const label = [
        element.getAttribute('title'),
        element.getAttribute('aria-label'),
        element.textContent,
        element.className,
      ]
        .filter((value): value is string => typeof value === 'string')
        .join(' ')
        .toLowerCase();

      const href = element instanceof HTMLAnchorElement ? element.href : '';
      return (
        href.includes('record=') &&
        /前のレコード|次のレコード|previous record|next record|prev|next/.test(label)
      );
    }
  );
  return Array.from(new Set([...elements, ...labeledElements])).filter(
    (element) => !element.closest(`#${RECORD_NAVIGATION_ELEMENT_ID}`)
  );
};

const hideStandardRecordNavigation = () => {
  const elements = getStandardRecordNavigationElements();
  for (const element of elements) {
    element.dataset.ribbitStandardRecordNavigationHidden = 'true';
    element.style.display = 'none';
  }
  return elements[0]?.parentElement ?? null;
};

const getStandardRecordNavigationContainer = () =>
  document.querySelector<HTMLElement>(STANDARD_RECORD_NAVIGATION_CONTAINER_SELECTOR);

const hideStandardRecordNavigationContainerChildren = (container: HTMLElement) => {
  for (const child of Array.from(container.children)) {
    if (!(child instanceof HTMLElement) || child.id === RECORD_NAVIGATION_ELEMENT_ID) {
      continue;
    }
    child.dataset.ribbitStandardRecordNavigationHidden = 'true';
    child.style.display = 'none';
  }
};

const getHeaderMenuSpaceElement = () => {
  const getElement = kintone.app.record.getHeaderMenuSpaceElement;
  return typeof getElement === 'function' ? getElement() : null;
};

const createRecordNavigationButton = (params: {
  context: StoredRecordNavigationContext;
  contextId: string;
  label: string;
  recordId: string | undefined;
  text: string;
}) => {
  const element = params.recordId ? document.createElement('a') : document.createElement('span');
  element.dataset.ribbitRecordNavigationButton = 'true';
  element.setAttribute('aria-label', params.label);
  element.setAttribute('title', params.label);
  element.textContent = params.text;

  if (params.recordId) {
    const anchor = element as HTMLAnchorElement;
    anchor.href = buildRecordDetailHref({
      contextId: params.contextId,
      queryString: params.context.queryString,
      recordId: params.recordId,
      viewId: params.context.viewId,
    });
  } else {
    element.dataset.ribbitRecordNavigationDisabled = 'true';
    element.setAttribute('aria-disabled', 'true');
  }

  return element;
};

const mountRecordNavigation = (params: {
  context: StoredRecordNavigationContext;
  contextId: string;
  currentIndex: number;
}) => {
  document.getElementById(RECORD_NAVIGATION_ELEMENT_ID)?.remove();

  const previousRecordId = params.context.recordIds[params.currentIndex - 1];
  const nextRecordId = params.context.recordIds[params.currentIndex + 1];
  const container = document.createElement('nav');
  container.id = RECORD_NAVIGATION_ELEMENT_ID;
  container.className = recordNavigationClassName;
  container.setAttribute('aria-label', 'レコード移動');
  container.append(
    createRecordNavigationButton({
      context: params.context,
      contextId: params.contextId,
      label: '前のレコード',
      recordId: previousRecordId,
      text: '<',
    }),
    createRecordNavigationButton({
      context: params.context,
      contextId: params.contextId,
      label: '次のレコード',
      recordId: nextRecordId,
      text: '>',
    })
  );

  const standardNavigationContainer = getStandardRecordNavigationContainer();
  if (standardNavigationContainer) {
    hideStandardRecordNavigationContainerChildren(standardNavigationContainer);
    standardNavigationContainer.insertBefore(container, standardNavigationContainer.firstChild);
    return true;
  }

  const standardNavigationParent = hideStandardRecordNavigation();
  if (standardNavigationParent) {
    standardNavigationParent.insertBefore(container, standardNavigationParent.firstChild);
    return true;
  }

  const headerMenuSpaceElement = getHeaderMenuSpaceElement();
  if (headerMenuSpaceElement) {
    headerMenuSpaceElement.insertBefore(container, headerMenuSpaceElement.firstChild);
    return true;
  }

  return false;
};

export const scheduleExpiredRecordNavigationContextCleanup = () => {
  if (cleanupScheduled) {
    return;
  }

  try {
    cleanupNextIndex = localStorage.length - 1;
  } catch {
    return;
  }

  cleanupScheduled = true;
  scheduleIdleTask(cleanupExpiredRecordNavigationContexts);
};

export const buildRecordDetailHref = ({
  contextId,
  queryString = '',
  recordId,
  viewId,
}: BuildRecordDetailHrefParams) => {
  const params = new URLSearchParams();
  params.set('record', recordId);
  params.set('l.view', viewId);
  if (queryString) {
    params.set('l.q', queryString);
  }
  if (contextId) {
    params.set(RECORD_NAVIGATION_URL_PARAM, contextId);
  }
  return `${getRecordDetailPath()}${isMobile() ? '?' : '#'}${params.toString()}`;
};

export const buildRecordDetailHrefFromCondition = ({
  condition,
  contextId,
  queryString,
  recordId,
}: Omit<BuildRecordDetailHrefParams, 'viewId'> & { condition: PluginCondition }) =>
  buildRecordDetailHref({
    contextId,
    queryString,
    recordId,
    viewId: condition.viewId,
  });

export const saveRecordNavigationContext = ({
  appId,
  condition,
  contextId,
  queryString,
  recordIds,
  listSearchParams,
}: SaveRecordNavigationContextParams) => {
  if (!recordIds.length) {
    return;
  }

  try {
    localStorage.setItem(
      getStorageKey(contextId),
      JSON.stringify({
        appId,
        viewId: condition.viewId,
        queryString,
        recordIds,
        expiresAt: Date.now() + RECORD_NAVIGATION_TTL_MS,
        listSearchParams,
      } satisfies StoredRecordNavigationContext)
    );
    scheduleExpiredRecordNavigationContextCleanup();
  } catch {
    return;
  }
};

export const initializeRecordDetailNavigation = (event: RecordDetailShowEvent) => {
  const contextId = getRecordNavigationContextIdFromLocation();
  if (!contextId) {
    return;
  }

  const context = restoreRecordNavigationContext(contextId);
  if (!context) {
    return;
  }

  const currentAppId = String(kintone.app.getId() ?? '');
  if (context.appId !== currentAppId) {
    return;
  }

  const currentRecordId = String(event.record.$id?.value ?? getRecordIdFromLocation() ?? '');
  const currentIndex = context.recordIds.indexOf(currentRecordId);
  if (currentIndex < 0) {
    return;
  }

  let attempts = 0;
  const mount = () => {
    attempts++;
    const mounted = mountRecordNavigation({ context, contextId, currentIndex });
    const breadcrumbApplied = applyBreadcrumbListLink(context);
    if ((!mounted || !breadcrumbApplied) && attempts < 5) {
      window.setTimeout(mount, 100);
    }
  };
  mount();
};

const getListPathFromDetailPath = () => {
  const pathname = location.pathname.replace(/\/+$/, '');
  return pathname.endsWith('/show') ? `${pathname.slice(0, -'/show'.length)}/` : `${pathname}/`;
};

export const buildListUrl = (context: StoredRecordNavigationContext) => {
  const params = new URLSearchParams();
  params.set('view', context.viewId);
  // `q` は queryString の有無にかかわらず付与しない。空の `q=` は kintone に
  // 「全レコード対象」と解釈され、一覧に設定済みの絞り込み条件が無効化されてしまう。
  // 非空の場合も、標準検索などによる一時的な条件で一覧のフィルタを上書きさせないため、
  // 意図的に付与しない。保持するのはプラグイン独自のフィルタ(sv_*)のみとする。
  if (context.listSearchParams) {
    for (const [key, value] of Object.entries(context.listSearchParams)) {
      params.set(key, value);
    }
  }
  return `${getListPathFromDetailPath()}?${params.toString()}`;
};

/**
 * 既存のパンくずリスト「一覧」リンクの href を保ったまま、`sv_*` クエリパラメータのみを付与する。
 * kintone 標準のリンク構造（パス・`q`・`view` など）を尊重するため、上書きではなくマージを行う。
 */
const appendListSearchParamsToHref = (
  originalHref: string,
  context: StoredRecordNavigationContext
) => {
  if (!context.listSearchParams || Object.keys(context.listSearchParams).length === 0) {
    return originalHref;
  }
  try {
    const url = new URL(originalHref, location.href);
    for (const [key, value] of Object.entries(context.listSearchParams)) {
      url.searchParams.set(key, value);
    }
    // 同一オリジンの場合はパス + クエリ + ハッシュのみを返し、不要な絶対URL化を避ける
    if (url.origin === location.origin) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
    return url.toString();
  } catch {
    return originalHref;
  }
};

/**
 * パンくずリストの「一覧」項目を、検索条件を保持した一覧URLに差し替える。
 * カスタマイズビューでは標準UIに「一覧」が表示されないため、必要に応じて新規にliを挿入する。
 * 戻り値は適用に成功したかどうか（パンくずDOMが見つからない初期描画では false を返してリトライさせる）。
 */
const applyBreadcrumbListLink = (context: StoredRecordNavigationContext) => {
  const breadcrumb = document.querySelector<HTMLElement>(BREADCRUMB_PATH_SELECTOR);
  if (!breadcrumb) {
    return false;
  }

  const existing = breadcrumb.querySelector<HTMLElement>('.gaia-argoui-app-breadcrumb-context');
  if (existing) {
    // 既存の「一覧」リンクが kintone により描画されている場合は、
    // href を再構築せずに `sv_*` クエリパラメータのみを追記する。
    const anchor = existing.querySelector<HTMLAnchorElement>('a');
    if (anchor) {
      if (anchor.dataset[RECORD_NAVIGATION_BREADCRUMB_MARKER] !== 'true') {
        anchor.href = appendListSearchParamsToHref(anchor.getAttribute('href') ?? '', context);
        anchor.dataset[RECORD_NAVIGATION_BREADCRUMB_MARKER] = 'true';
      }
    }
    return true;
  }

  // 「一覧」liが存在しないケースでは、検索条件を保持したリンクを新規挿入する。
  const recordItem = breadcrumb.querySelector<HTMLElement>('.gaia-argoui-app-breadcrumb-record');
  if (!recordItem) {
    return false;
  }

  if (
    recordItem.previousElementSibling instanceof HTMLElement &&
    recordItem.previousElementSibling.dataset[RECORD_NAVIGATION_BREADCRUMB_MARKER] === 'divider'
  ) {
    // 既に挿入済み
    return true;
  }

  const contextLi = document.createElement('li');
  contextLi.className = 'gaia-argoui-app-breadcrumb-context';
  contextLi.dataset[RECORD_NAVIGATION_BREADCRUMB_MARKER] = 'true';

  const caption = document.createElement('span');
  caption.className = 'gaia-argoui-app-breadcrumb-item-caption';
  caption.textContent = '一覧:';
  contextLi.appendChild(caption);

  const anchor = document.createElement('a');
  anchor.className = 'gaia-argoui-app-breadcrumb-item gaia-argoui-app-breadcrumb-link';
  anchor.href = buildListUrl(context);
  anchor.title = '一覧に戻る';
  anchor.textContent = '一覧に戻る';
  contextLi.appendChild(anchor);

  const divider = document.createElement('li');
  divider.className = 'gaia-argoui-app-breadcrumb-divider';
  divider.setAttribute('aria-hidden', 'true');
  divider.dataset[RECORD_NAVIGATION_BREADCRUMB_MARKER] = 'divider';

  recordItem.parentElement?.insertBefore(contextLi, recordItem);
  recordItem.parentElement?.insertBefore(divider, recordItem);
  return true;
};
