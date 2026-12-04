import { describe, expect, it } from 'vitest';
import { hasPdfSignature, isPdfFileTarget, normalizePdfOpenParams, toSafePdfBlob } from './files';

describe('pdf-preview files utilities', () => {
  describe('isPdfFileTarget', () => {
    it('拡張子または MIME タイプで PDF ファイルを判定する', () => {
      expect(isPdfFileTarget({ fileName: 'report.pdf' })).toBe(true);
      expect(isPdfFileTarget({ fileName: 'REPORT.PDF' })).toBe(true);
      expect(isPdfFileTarget({ fileName: 'noext', contentType: 'application/pdf' })).toBe(true);
      expect(
        isPdfFileTarget({ fileName: 'noext', contentType: 'application/pdf; charset=utf-8' })
      ).toBe(true);
      expect(isPdfFileTarget({ fileName: 'archive.zip', contentType: 'application/zip' })).toBe(
        false
      );
      expect(isPdfFileTarget(null as unknown as { fileName: string })).toBe(false);
    });
  });

  describe('normalizePdfOpenParams', () => {
    it('fileKey のみでも受け付け、任意の fileName / contentType をトリムする', () => {
      expect(normalizePdfOpenParams({ fileKey: 'pdf-key-1' })).toEqual({
        fileKey: 'pdf-key-1',
      });
      expect(
        normalizePdfOpenParams({
          fileKey: 'pdf-key-2',
          fileName: '  invoice.pdf  ',
          contentType: '  application/pdf  ',
        })
      ).toEqual({
        fileKey: 'pdf-key-2',
        fileName: 'invoice.pdf',
        contentType: 'application/pdf',
      });
      expect(
        normalizePdfOpenParams({ fileKey: 'pdf-key-3', fileName: '   ', contentType: '' })
      ).toEqual({
        fileKey: 'pdf-key-3',
      });
    });

    it('不正な入力や危険な fileKey を拒否する', () => {
      expect(normalizePdfOpenParams(null)).toBeNull();
      expect(normalizePdfOpenParams('raw-file-key')).toBeNull();
      expect(normalizePdfOpenParams({ fileKey: '' })).toBeNull();
      expect(normalizePdfOpenParams({ fileKey: 'bad&key' })).toBeNull();
      expect(normalizePdfOpenParams({ fileKey: 'ok', fileName: 123 })).toBeNull();
      expect(normalizePdfOpenParams({ fileKey: 'ok', contentType: true })).toBeNull();
    });
  });

  describe('PDF ヘッダ検証と安全な Blob 生成', () => {
    it('正当な PDF を検証し MIME タイプを application/pdf に固定する', async () => {
      const raw = new Blob(['%PDF-1.7\n%body'], { type: 'application/octet-stream' });
      const safe = await toSafePdfBlob(raw);
      expect(safe).not.toBeNull();
      expect(safe?.type).toBe('application/pdf');
    });

    it('UTF-8 BOM および先頭空白付き PDF を許容する', () => {
      const withBom = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('%PDF-2.0\n')]);
      expect(hasPdfSignature(withBom)).toBe(true);
    });

    it('偽装 HTML・ポリグロット HTML・不正バージョン・空ファイルを拒否する', async () => {
      const html = new Blob(['<!doctype html><script>alert(1)</script>'], { type: 'text/html' });
      const polyglot = new Blob(['<!doctype html><!--%PDF-1.7--><script>alert(1)</script>'], {
        type: 'text/html',
      });
      const badVersion = new Blob(['%PDF-xyz\n'], { type: 'application/pdf' });
      const empty = new Blob([], { type: 'application/pdf' });

      expect(await toSafePdfBlob(html)).toBeNull();
      expect(await toSafePdfBlob(polyglot)).toBeNull();
      expect(await toSafePdfBlob(badVersion)).toBeNull();
      expect(await toSafePdfBlob(empty)).toBeNull();
    });
  });
});
