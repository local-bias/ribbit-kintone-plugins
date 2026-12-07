import sqlite3InitModule, { type Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { SQLITE_WASM_GZIP_BASE64 } from './generated/sqlite3-wasm-gzip';

let sqlitePromise: Promise<Sqlite3Static> | null = null;

/**
 * Base64 文字列を Uint8Array に復号する。
 * fetch() を一切使わないことで、kintone 上の CSP 制約や完全オフライン環境・Node テスト環境で同一動作させる。
 */
export const decodeBase64ToBytes = (base64: string): Uint8Array => {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
};

/**
 * gzip 圧縮されたバイナリを標準の DecompressionStream('gzip') で展開する。
 */
export const gunzipBytes = async (compressed: Uint8Array): Promise<Uint8Array> => {
  const copy = new Uint8Array(compressed);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
};

/**
 * `@sqlite.org/sqlite-wasm` の pre-js が `Module.instantiateWasm` を fetch ベースで上書きする挙動を抑止し、
 * 同梱済みの WASM バイナリから `WebAssembly.instantiate()` で直接初期化する Module 設定を構築する。
 * instantiate 失敗時に Promise が永久に pending になるのを防ぐため、`onError` で明示的にエラーを通知する。
 */
const createOfflineModuleArg = (
  wasmBinary: Uint8Array,
  onError: (error: unknown) => void
): Record<string, unknown> => {
  const moduleArg: Record<string, unknown> = {
    print: () => {},
    printErr: () => {},
  };

  const instantiateWasm = (
    imports: WebAssembly.Imports,
    onSuccess: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void
  ) => {
    const bufferCopy = new Uint8Array(wasmBinary).buffer;
    WebAssembly.instantiate(bufferCopy, imports).then(
      (result) => {
        onSuccess(result.instance, result.module);
      },
      (error) => {
        onError(error);
      }
    );
    return {};
  };

  Object.defineProperty(moduleArg, 'instantiateWasm', {
    configurable: false,
    enumerable: true,
    get: () => instantiateWasm,
    set: () => {
      // sqlite3.mjs の pre-js による fetch 実装への上書きを無視する
    },
  });

  return moduleArg;
};

const initOfflineSqlite = async (wasmBinary: Uint8Array): Promise<Sqlite3Static> => {
  const init = sqlite3InitModule as unknown as (
    options?: Record<string, unknown>
  ) => Promise<Sqlite3Static>;

  let rejectWasm!: (error: unknown) => void;
  const wasmFailure = new Promise<never>((_, reject) => {
    rejectWasm = reject;
  });

  const moduleArg = createOfflineModuleArg(wasmBinary, (error) => {
    rejectWasm(error instanceof Error ? error : new Error(String(error)));
  });

  const initPromise = init(moduleArg);
  // どちらが先に reject しても未処理 Rejection を起こさないように抑止
  initPromise.catch(() => {});

  return Promise.race([initPromise, wasmFailure]);
};

/**
 * インライン同梱された SQLite WASM を初期化する（初回のみ展開・初期化し結果をキャッシュする）。
 * 外部通信を一切行わないため standalone プラグインでも動作する。
 */
export const loadSqlite3 = async (overrideWasmBinary?: Uint8Array): Promise<Sqlite3Static> => {
  if (overrideWasmBinary) {
    return initOfflineSqlite(overrideWasmBinary);
  }

  if (!sqlitePromise) {
    sqlitePromise = (async () => {
      const compressed = decodeBase64ToBytes(SQLITE_WASM_GZIP_BASE64);
      const wasmBinary = await gunzipBytes(compressed);
      return initOfflineSqlite(wasmBinary);
    })().catch((error) => {
      sqlitePromise = null;
      throw error;
    });
  }

  return sqlitePromise;
};
