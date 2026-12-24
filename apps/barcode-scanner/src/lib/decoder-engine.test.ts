import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { describe, expect, it } from 'vitest';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { prepareZXingModule as prepareWriter, writeBarcode } from 'zxing-wasm/writer';

const require = createRequire(import.meta.url);
const load = (p: string) => {
  const b = readFileSync(require.resolve(p));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};

// 同梱する読み取りエンジン（zxing-wasm）が、CDN を使わず手元の WASM で動くことを確かめる
describe('読み取りエンジン', () => {
  it('QRコードとJANコードを読み取り、種類を絞ると読まない', async () => {
    prepareWriter({ overrides: { wasmBinary: load('zxing-wasm/writer/zxing_writer.wasm') } });
    prepareZXingModule({ overrides: { wasmBinary: load('zxing-wasm/reader/zxing_reader.wasm') } });
    const qr = await writeBarcode('ABC-001,10', { format: 'QRCode', scale: 4 });
    const ean = await writeBarcode('4901234567894', { format: 'EAN13', scale: 3 });
    const r1 = await readBarcodes(qr.image as Blob, { formats: ['QRCode'] });
    const r2 = await readBarcodes(ean.image as Blob, { formats: ['AllLinear'] });
    const r3 = await readBarcodes(ean.image as Blob, { formats: ['QRCode'] });
    expect(r1[0]?.text).toBe('ABC-001,10');
    expect(r2[0]?.text).toBe('4901234567894');
    expect(r3).toHaveLength(0);
  });
});
