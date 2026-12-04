import { describe, expect, it, vi } from 'vitest';
import {
  canvasToBlobWithFallback,
  getFormatSupportList,
  isValidImageBlob,
  mimeTypeToImageFormat,
  resolveExportFormat,
} from './image';

describe('image format helpers', () => {
  describe('mimeTypeToImageFormat', () => {
    it('主要画像 MIME タイプを正しく変換する', () => {
      expect(mimeTypeToImageFormat('image/png')).toBe('png');
      expect(mimeTypeToImageFormat('image/webp')).toBe('webp');
      expect(mimeTypeToImageFormat('image/avif')).toBe('avif');
      expect(mimeTypeToImageFormat('image/jpeg')).toBe('jpeg');
      expect(mimeTypeToImageFormat('IMAGE/JPG; charset=binary')).toBe('jpeg');
      expect(mimeTypeToImageFormat('application/octet-stream')).toBeNull();
    });
  });

  describe('resolveExportFormat', () => {
    it('サポートされているフォーマットはそのまま返す', () => {
      const result = resolveExportFormat('avif', () => true);
      expect(result).toEqual({ actualFormat: 'avif', fellBack: false });
    });

    it('AVIF 非対応かつ WebP 対応の場合は WebP へフォールバックする', () => {
      const result = resolveExportFormat('avif', (fmt) => fmt === 'webp' || fmt === 'png');
      expect(result).toEqual({ actualFormat: 'webp', fellBack: true });
    });

    it('AVIF・WebP ともに非対応の場合は PNG へフォールバックする', () => {
      const result = resolveExportFormat('avif', (fmt) => fmt === 'png');
      expect(result).toEqual({ actualFormat: 'png', fellBack: true });
    });

    it('WebP 非対応の場合は PNG へフォールバックする', () => {
      const result = resolveExportFormat('webp', (fmt) => fmt === 'png');
      expect(result).toEqual({ actualFormat: 'png', fellBack: true });
    });
  });

  describe('getFormatSupportList', () => {
    it('4フォーマットすべての判定結果を返す', () => {
      const list = getFormatSupportList((fmt) => fmt === 'png' || fmt === 'webp');
      expect(list).toEqual([
        { format: 'png', label: 'PNG', supported: true },
        { format: 'webp', label: 'WebP', supported: true },
        { format: 'avif', label: 'AVIF', supported: false },
        { format: 'jpeg', label: 'JPEG', supported: false },
      ]);
    });
  });

  describe('canvasToBlobWithFallback', () => {
    it('要求フォーマットでエンコード成功時はそのまま返す', async () => {
      const fakeCanvas = {
        toBlob: vi.fn((cb: BlobCallback, mime?: string) => {
          cb(new Blob(['webp-data'], { type: mime ?? 'image/webp' }));
        }),
      } as unknown as HTMLCanvasElement;

      const result = await canvasToBlobWithFallback(fakeCanvas, 'webp', 0.85, () => true);
      expect(result.actualFormat).toBe('webp');
      expect(result.extension).toBe('webp');
      expect(result.mimeType).toBe('image/webp');
      expect(result.fellBack).toBe(false);
      expect(fakeCanvas.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/webp', 0.85);
    });

    it('ブラウザが静かに image/png を返した場合も実 MIME と拡張子を png に一致させる', async () => {
      const fakeCanvas = {
        toBlob: vi.fn((cb: BlobCallback) => {
          cb(new Blob(['png-fallback'], { type: 'image/png' }));
        }),
      } as unknown as HTMLCanvasElement;

      const result = await canvasToBlobWithFallback(fakeCanvas, 'avif', 0.9, () => true);
      expect(result.actualFormat).toBe('png');
      expect(result.extension).toBe('png');
      expect(result.mimeType).toBe('image/png');
      expect(result.fellBack).toBe(true);
    });

    it('toBlob が null を返して失敗した場合は PNG で再試行する', async () => {
      let callCount = 0;
      const fakeCanvas = {
        toBlob: vi.fn((cb: BlobCallback, mime?: string) => {
          callCount += 1;
          if (callCount === 1) {
            cb(null);
            return;
          }
          cb(new Blob(['png-retry'], { type: mime ?? 'image/png' }));
        }),
      } as unknown as HTMLCanvasElement;

      const result = await canvasToBlobWithFallback(fakeCanvas, 'webp', 0.8, () => true);
      expect(callCount).toBe(2);
      expect(result.actualFormat).toBe('png');
      expect(result.extension).toBe('png');
      expect(result.fellBack).toBe(true);
    });

    it('toBlob 失敗後の PNG 再試行で blob.type が空でも actualFormat は png になる', async () => {
      let callCount = 0;
      const fakeCanvas = {
        toBlob: vi.fn((cb: BlobCallback) => {
          callCount += 1;
          if (callCount === 1) {
            cb(null);
            return;
          }
          cb(new Blob(['png-retry'], { type: '' }));
        }),
      } as unknown as HTMLCanvasElement;

      const result = await canvasToBlobWithFallback(fakeCanvas, 'avif', 0.8, () => true);
      expect(result.actualFormat).toBe('png');
      expect(result.extension).toBe('png');
      expect(result.mimeType).toBe('image/png');
      expect(result.fellBack).toBe(true);
    });
  });

  describe('isValidImageBlob', () => {
    it('画像 Blob や汎用バイナリのみ有効と判定しエラー JSON や空 Blob を弾く', () => {
      expect(isValidImageBlob(new Blob(['ok'], { type: 'image/webp' }))).toBe(true);
      expect(isValidImageBlob(new Blob(['ok'], { type: 'application/octet-stream' }))).toBe(true);
      expect(isValidImageBlob(new Blob(['{"message":"err"}'], { type: 'application/json' }))).toBe(
        false
      );
      expect(isValidImageBlob(new Blob(['<html>err</html>'], { type: 'text/html' }))).toBe(false);
      expect(isValidImageBlob(new Blob([], { type: 'image/png' }))).toBe(false);
    });
  });
});
