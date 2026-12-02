import { afterEach, vi } from 'vitest';

/**
 * 日付・日時のテストが実行環境のタイムゾーンに依存しないよう JST に固定する。
 */
process.env.TZ = 'Asia/Tokyo';

const globalRecord = globalThis as Record<string, unknown>;

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (index: number) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
}

function isStorageLike(value: unknown): value is Storage {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Storage).getItem === 'function' &&
    typeof (value as Storage).setItem === 'function' &&
    typeof (value as Storage).clear === 'function'
  );
}

/**
 * `detectGuestSpaceId`（`@/lib/global` 経由）などが `location` を参照するため、
 * `happy-dom` 等で既に定義されていない場合のみ通常スペースのアプリ URL をベースラインとして設定する。
 *
 * ※ `vi.stubGlobal` を使うと、個別テストの `afterEach(() => vi.unstubAllGlobals())` で
 * 共通スタブごと `undefined` に戻されてしまうため、`globalThis` へ直接代入する。
 */
if (typeof globalThis.location === 'undefined') {
  globalRecord.location = {
    origin: 'https://example.cybozu.com',
    href: 'https://example.cybozu.com/k/1/',
    pathname: '/k/1/',
    search: '',
  };
}

/**
 * kintone ランタイムが存在しないテスト環境向けに、`@/lib/global` や
 * `@konomi-app/kintone-utilities` のモジュール読み込み時に参照される最小限のスタブをベースラインとして設定する。
 */
const defaultProxyStub = vi.fn();

if (typeof globalRecord.kintone === 'undefined') {
  globalRecord.kintone = {
    $PLUGIN_ID: 'test-plugin-id',
    getLoginUser: () => ({
      id: '1',
      code: 'test-user',
      name: 'Test User',
      language: 'ja',
    }),
    app: {
      getId: () => 1,
      getQueryCondition: () => '',
      getQuery: () => '',
      getLookupTargetAppId: () => null,
      record: {
        get: () => null,
        set: () => {},
      },
    },
    mobile: {
      app: {
        getId: () => null,
      },
    },
    plugin: {
      app: {
        getConfig: () => ({}),
        proxy: defaultProxyStub,
      },
    },
  };
}

/**
 * Node.js 25+ では `globalThis.localStorage` が実験的 Web Storage の getter として定義されており、
 * `--localstorage-file` 未指定のまま参照するだけで `ExperimentalWarning` を出力する。
 * Vitest の `happy-dom` 環境でも `globalThis.localStorage` は Node 側の getter が露出したままのため、
 * `Object.getOwnPropertyDescriptor` で getter を評価せずに状態を確認し、
 * 有効な `Storage` インスタンスが値として直接設定されていない場合はインメモリスタブへ統一する。
 */
let fallbackMemoryStorage: Storage | null = null;
const localStorageDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
if (!localStorageDesc || !('value' in localStorageDesc) || !isStorageLike(localStorageDesc.value)) {
  fallbackMemoryStorage = createMemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    value: fallbackMemoryStorage,
    configurable: true,
    writable: true,
    enumerable: true,
  });
}

/**
 * テストケース間での状態リーク（`localStorage` 残留や `kintone.plugin.app.proxy` のモック履歴）を防止する。
 */
afterEach(() => {
  defaultProxyStub.mockReset();
  try {
    fallbackMemoryStorage?.clear();
    const currentDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    if (currentDesc && 'value' in currentDesc && isStorageLike(currentDesc.value)) {
      currentDesc.value.clear();
    }
  } catch {
    // 個別テストが読み取り専用・例外送出する localStorage モックを差し込んでいる場合は無視する
  }
});
