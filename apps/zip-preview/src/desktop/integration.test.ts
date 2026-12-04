import { store } from '@repo/jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isZipFileTarget,
  registerZipPreviewIntegration,
  ZIP_PREVIEW_API_VERSION,
  ZIP_PREVIEW_CLOSE_EVENT,
  ZIP_PREVIEW_GLOBAL_KEY,
  ZIP_PREVIEW_OPEN_EVENT,
  ZIP_PREVIEW_READY_EVENT,
  type ZipPreviewIntegrationHandle,
  type ZipPreviewOpenParams,
  type ZipPreviewReadyEventDetail,
} from './integration';
import {
  previewZipFileKeyAtom,
  previewZipFileNameAtom,
  selectedFileContentKeyAtom,
} from './public-state';
import { handleDrawerCloseAtom, showDrawerAtom } from './states/drawer';

describe('zip-preview integration API', () => {
  let activeHandle: ZipPreviewIntegrationHandle | null = null;

  afterEach(() => {
    activeHandle?.unregister();
    activeHandle = null;
    store.set(handleDrawerCloseAtom);
    vi.restoreAllMocks();
  });

  describe('isZipFileTarget', () => {
    it('拡張子または MIME タイプで ZIP ファイルを判定する', () => {
      expect(isZipFileTarget({ fileName: 'archive.zip' })).toBe(true);
      expect(isZipFileTarget({ fileName: 'ARCHIVE.ZIP' })).toBe(true);
      expect(isZipFileTarget({ fileName: 'noext', contentType: 'application/zip' })).toBe(true);
      expect(
        isZipFileTarget({
          fileName: 'noext',
          contentType: 'application/x-zip-compressed; charset=utf-8',
        })
      ).toBe(true);
      expect(isZipFileTarget({ fileName: 'report.pdf', contentType: 'application/pdf' })).toBe(
        false
      );
      expect(isZipFileTarget(null as unknown as { fileName: string })).toBe(false);
    });
  });

  describe('グローバル API の登録と操作', () => {
    it('window に freeze された API を公開し、ready イベントを発火する', () => {
      const readyEvents: ZipPreviewReadyEventDetail[] = [];
      const onReady = (event: Event) => {
        readyEvents.push((event as CustomEvent<ZipPreviewReadyEventDetail>).detail);
      };
      window.addEventListener(ZIP_PREVIEW_READY_EVENT, onReady);

      try {
        activeHandle = registerZipPreviewIntegration();
        const api = window[ZIP_PREVIEW_GLOBAL_KEY];

        expect(api).toBe(activeHandle.api);
        expect(api?.version).toBe(ZIP_PREVIEW_API_VERSION);
        expect(Object.isFrozen(api)).toBe(true);
        expect(Object.getOwnPropertyDescriptor(window, ZIP_PREVIEW_GLOBAL_KEY)?.writable).toBe(
          false
        );
        expect(readyEvents).toEqual([{ version: ZIP_PREVIEW_API_VERSION, api }]);
      } finally {
        window.removeEventListener(ZIP_PREVIEW_READY_EVENT, onReady);
      }
    });

    it('open / isOpen / close がストア状態を更新し、別 ZIP を開くと選択中エントリをリセットする', () => {
      const onBeforeOpen = vi.fn();
      activeHandle = registerZipPreviewIntegration({ onBeforeOpen });
      const api = activeHandle.api;

      store.set(selectedFileContentKeyAtom, 'old/entry.txt');

      expect(api.open({ fileKey: 'zip-001', fileName: 'bundle.zip' })).toBe(true);
      expect(onBeforeOpen).toHaveBeenCalledTimes(1);
      expect(api.isOpen()).toBe(true);
      expect(store.get(previewZipFileKeyAtom)).toBe('zip-001');
      expect(store.get(previewZipFileNameAtom)).toBe('bundle.zip');
      expect(store.get(selectedFileContentKeyAtom)).toBeNull();

      api.close();

      expect(api.isOpen()).toBe(false);
      expect(store.get(showDrawerAtom)).toBe(false);
      expect(store.get(previewZipFileKeyAtom)).toBeNull();
      expect(store.get(previewZipFileNameAtom)).toBeNull();
    });

    it('不正な引数または onBeforeOpen の例外時は false を返し状態を変更しない', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      activeHandle = registerZipPreviewIntegration();

      expect(activeHandle.api.open(null as unknown as ZipPreviewOpenParams)).toBe(false);
      expect(activeHandle.api.open({ fileKey: 'bad&key', fileName: 'a.zip' })).toBe(false);
      expect(activeHandle.api.open({ fileKey: 'ok', fileName: '   ' })).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);

      activeHandle.unregister();
      activeHandle = registerZipPreviewIntegration({
        onBeforeOpen: () => {
          throw new Error('mount failed');
        },
      });
      expect(activeHandle.api.open({ fileKey: 'ok', fileName: 'a.zip' })).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('CustomEvent 連携と重複登録ガード', () => {
    it('open / close イベントが cancelable + preventDefault で受理通知を行う', () => {
      activeHandle = registerZipPreviewIntegration();

      const openEvent = new CustomEvent(ZIP_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: 'zip-event-1', fileName: 'docs.zip' },
      });
      expect(window.dispatchEvent(openEvent)).toBe(false);
      expect(openEvent.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(true);

      const invalidOpenEvent = new CustomEvent(ZIP_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: '', fileName: 'docs.zip' },
      });
      expect(window.dispatchEvent(invalidOpenEvent)).toBe(true);
      expect(invalidOpenEvent.defaultPrevented).toBe(false);

      const closeEvent = new CustomEvent(ZIP_PREVIEW_CLOSE_EVENT, { cancelable: true });
      expect(window.dispatchEvent(closeEvent)).toBe(false);
      expect(closeEvent.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(false);
    });

    it('二重登録時は既存ハンドルを返し unregister で完全に解除される', () => {
      const onBeforeOpen1 = vi.fn();
      const onBeforeOpen2 = vi.fn();

      activeHandle = registerZipPreviewIntegration({ onBeforeOpen: onBeforeOpen1 });
      const second = registerZipPreviewIntegration({ onBeforeOpen: onBeforeOpen2 });
      expect(second).toBe(activeHandle);

      window.dispatchEvent(
        new CustomEvent(ZIP_PREVIEW_OPEN_EVENT, {
          cancelable: true,
          detail: { fileKey: 'dup-zip', fileName: 'a.zip' },
        })
      );
      expect(onBeforeOpen1).toHaveBeenCalledTimes(1);
      expect(onBeforeOpen2).not.toHaveBeenCalled();

      activeHandle.unregister();
      activeHandle = null;
      expect(window[ZIP_PREVIEW_GLOBAL_KEY]).toBeUndefined();
    });
  });
});
