import {
  prepareZXingModule,
  purgeZXingModule,
  type ReaderOptions,
  readBarcodes,
} from 'zxing-wasm/reader';
import wasmModuleBytes from 'zxing-wasm/reader/zxing_reader.wasm' with { type: 'bytes' };
import type { CodeKind } from '@/schema/plugin-config';
import { resolveFormats } from './scan-plan';

let prepared = false;

/**
 * 同梱した WASM の中身。zxing-wasm 自身の型は URL 文字列として宣言しているが、
 * `with { type: 'bytes' }` で読み込むとビルド時に Uint8Array として埋め込まれる。
 */
const toWasmBinary = (): ArrayBuffer => {
  const bytes = wasmModuleBytes as unknown as Uint8Array;
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

/**
 * 読み取りエンジン（WebAssembly）を準備する。
 * 既定では jsDelivr から WASM を取りに行くが、外部への通信を避けるため、
 * プラグインに同梱した WASM を使う。
 */
const ensurePrepared = (): void => {
  if (prepared) {
    return;
  }
  prepareZXingModule({
    overrides: { wasmBinary: toWasmBinary() },
    fireImmediately: false,
  });
  prepared = true;
};

const buildOptions = (kind: CodeKind): ReaderOptions => {
  const formats = resolveFormats(kind);
  return {
    tryHarder: true,
    maxNumberOfSymbols: 1,
    ...(formats.length > 0 ? { formats: formats as ReaderOptions['formats'] } : {}),
  };
};

/**
 * 画像（カメラの1コマや撮影した写真）からコードを読み取る。読み取れなければ null。
 */
export const decodeImage = async (
  input: ImageData | Blob,
  kind: CodeKind
): Promise<string | null> => {
  ensurePrepared();
  try {
    const results = await readBarcodes(input, buildOptions(kind));
    const hit = results.find((result) => result.isValid && result.text !== '');
    return hit?.text ?? null;
  } catch (error) {
    purgeZXingModule();
    prepared = false;
    throw error;
  }
};
