interface SavedAxisOverflow {
  value: string;
  priority: string;
}

/**
 * `@repo/ui` (`packages/ui/src/web-components/scroll-lock.ts`) と同一の共有プロトコル。
 * 同一 kintone ページ上で新旧プラグインが同居しても、参照カウントと復元値を壊さない。
 * フィールドは後方互換な追加のみ行い、`@1` は上げない。
 */
interface SharedScrollLockStore {
  count: number;
  saved: string | null;
  savedGutter?: string | null;
  savedOverflowX?: SavedAxisOverflow | null;
  savedOverflowY?: SavedAxisOverflow | null;
}

const SHARED_SCROLL_LOCK_KEY = Symbol.for('@konomi-app/ui:scroll-lock@1');
const DOC_STORES_KEY = Symbol.for('@repo/design-system/scroll-lock-docs');

function getOrDefineGlobal<T extends object>(key: symbol, init: () => T): T {
  const g = globalThis as unknown as Record<symbol, T | undefined>;
  const existing = g[key];
  if (existing) {
    return existing;
  }
  const created = init();
  Object.defineProperty(globalThis, key, {
    value: created,
    configurable: true,
    enumerable: false,
    writable: false,
  });
  return created;
}

function getStore(doc: Document): SharedScrollLockStore {
  if (typeof document !== 'undefined' && doc === document) {
    return getOrDefineGlobal<SharedScrollLockStore>(SHARED_SCROLL_LOCK_KEY, () => ({
      count: 0,
      saved: null,
    }));
  }

  const docStores = getOrDefineGlobal<WeakMap<Document, SharedScrollLockStore>>(
    DOC_STORES_KEY,
    () => new WeakMap<Document, SharedScrollLockStore>()
  );
  let store = docStores.get(doc);
  if (!store) {
    store = { count: 0, saved: null };
    docStores.set(doc, store);
  }
  return store;
}

function hasRootScrollbar(doc: Document): boolean {
  const win = doc.defaultView;
  const html = doc.documentElement;
  if (!win || !html || html.clientWidth <= 0) {
    return false;
  }
  return win.innerWidth - html.clientWidth > 0;
}

function restoreOverflow(style: CSSStyleDeclaration, store: SharedScrollLockStore): void {
  if (store.savedOverflowX || store.savedOverflowY) {
    style.removeProperty('overflow');
    if (store.savedOverflowX?.value) {
      style.setProperty('overflow-x', store.savedOverflowX.value, store.savedOverflowX.priority);
    }
    if (store.savedOverflowY?.value) {
      style.setProperty('overflow-y', store.savedOverflowY.value, store.savedOverflowY.priority);
    }
    return;
  }
  style.overflow = store.saved ?? '';
}

/**
 * 背景ページのスクロールを参照カウント付きでロックし、べき等な解除関数を返す。
 *
 * - `document.documentElement`（`<html>`）のみを操作し、`<body>` には触れない
 *   （`<body>` への `overflow: hidden` による `position: sticky` 崩れと旧 MUI プラグイン競合を回避）。
 * - 常設スクロールバーがある環境では `scrollbar-gutter: stable` を一時付与し、
 *   `position: fixed` な kintone ヘッダー等も含めた横ズレを防ぐ。
 */
export function acquireScrollLock(doc: Document | null | undefined): () => void {
  if (!doc?.documentElement) {
    return () => {};
  }

  const store = getStore(doc);
  if (store.count === 0) {
    const html = doc.documentElement;
    const style = html.style;
    store.saved = style.overflow;
    store.savedOverflowX = {
      value: style.getPropertyValue('overflow-x'),
      priority: style.getPropertyPriority('overflow-x'),
    };
    store.savedOverflowY = {
      value: style.getPropertyValue('overflow-y'),
      priority: style.getPropertyPriority('overflow-y'),
    };
    store.savedGutter = null;

    const win = doc.defaultView;
    const computedGutter = win ? win.getComputedStyle(html).scrollbarGutter : '';
    const hasStableGutter = typeof computedGutter === 'string' && computedGutter.includes('stable');

    if (hasRootScrollbar(doc) && !hasStableGutter) {
      store.savedGutter = style.scrollbarGutter;
      style.scrollbarGutter = 'stable';
    }
    style.overflow = 'hidden';
  }
  store.count += 1;

  let released = false;
  return () => {
    if (released) {
      return;
    }
    released = true;

    if (store.count <= 0) {
      return;
    }
    store.count -= 1;
    if (store.count === 0) {
      const style = doc.documentElement.style;
      restoreOverflow(style, store);
      store.saved = null;
      store.savedOverflowX = null;
      store.savedOverflowY = null;
      if (store.savedGutter != null) {
        style.scrollbarGutter = store.savedGutter;
      }
      store.savedGutter = null;
    }
  };
}
