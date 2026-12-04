import { describe, expect, it } from 'vitest';
import { hasPdfSignature, toSafePdfBlob } from './pdf';

describe('PDF プレビューの安全性検証', () => {
  it('標準的な PDF ヘッダを正当と判定し MIME タイプを application/pdf に固定する', async () => {
    const raw = new Blob(['%PDF-1.7\n%mock body'], { type: 'application/octet-stream' });

    const safe = await toSafePdfBlob(raw);

    expect(safe).not.toBeNull();
    expect(safe?.type).toBe('application/pdf');
    expect(await safe?.text()).toBe('%PDF-1.7\n%mock body');
  });

  it('UTF-8 BOM および先頭空白付き PDF ヘッダを許容する', () => {
    const withSpaces = new TextEncoder().encode('   \r\n%PDF-1.4\nbody');
    expect(hasPdfSignature(withSpaces)).toBe(true);

    const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('%PDF-2.0\n')]);
    expect(hasPdfSignature(withBom)).toBe(true);
  });

  it('HTML を .pdf に偽装した Blob および HTML/PDF ポリグロットを拒否する', async () => {
    const disguisedHtml = new Blob(['<!doctype html><script>alert(1)</script>'], {
      type: 'text/html',
    });
    const polyglotHtml = new Blob(['<!doctype html><!--%PDF-1.7--><script>alert(1)</script>'], {
      type: 'text/html',
    });

    expect(await toSafePdfBlob(disguisedHtml)).toBeNull();
    expect(await toSafePdfBlob(polyglotHtml)).toBeNull();
  });

  it('JSON 埋め込み・不正バージョン・空ファイルを拒否する', async () => {
    const errorJson = new Blob([JSON.stringify({ message: 'missing %PDF-1.7 header' })], {
      type: 'application/json',
    });
    const badVersion = new Blob(['%PDF-abc\nbody'], { type: 'application/pdf' });
    const empty = new Blob([], { type: 'application/pdf' });

    expect(await toSafePdfBlob(errorJson)).toBeNull();
    expect(await toSafePdfBlob(badVersion)).toBeNull();
    expect(await toSafePdfBlob(empty)).toBeNull();
  });
});
