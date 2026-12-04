import { store } from '@repo/jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  PDF_PREVIEW_API_VERSION,
  PDF_PREVIEW_CLOSE_EVENT,
  PDF_PREVIEW_GLOBAL_KEY,
  PDF_PREVIEW_OPEN_EVENT,
  PDF_PREVIEW_READY_EVENT,
  type PdfPreviewIntegrationHandle,
  type PdfPreviewOpenParams,
  type PdfPreviewReadyEventDetail,
  registerPdfPreviewIntegration,
} from './integration';
import {
  handleDrawerCloseAtom,
  previewFileKeyAtom,
  previewFileNameAtom,
  showDrawerAtom,
} from './public-state';

describe('pdf-preview integration API', () => {
  let activeHandle: PdfPreviewIntegrationHandle | null = null;

  afterEach(() => {
    activeHandle?.unregister();
    activeHandle = null;
    store.set(handleDrawerCloseAtom);
    vi.restoreAllMocks();
  });

  describe('グローバル API の登録と操作', () => {
    it('window に freeze された API を公開し、ready イベントを発火する', () => {
      const readyEvents: PdfPreviewReadyEventDetail[] = [];
      const onReady = (event: Event) => {
        readyEvents.push((event as CustomEvent<PdfPreviewReadyEventDetail>).detail);
      };
      window.addEventListener(PDF_PREVIEW_READY_EVENT, onReady);

      try {
        activeHandle = registerPdfPreviewIntegration();
        const api = window[PDF_PREVIEW_GLOBAL_KEY];

        expect(api).toBe(activeHandle.api);
        expect(api?.version).toBe(PDF_PREVIEW_API_VERSION);
        expect(Object.isFrozen(api)).toBe(true);
        expect(Object.getOwnPropertyDescriptor(window, PDF_PREVIEW_GLOBAL_KEY)?.writable).toBe(
          false
        );
        expect(readyEvents).toEqual([{ version: PDF_PREVIEW_API_VERSION, api }]);
      } finally {
        window.removeEventListener(PDF_PREVIEW_READY_EVENT, onReady);
      }
    });

    it('open / isOpen / close / canPreview が正しく動作する', () => {
      const onBeforeOpen = vi.fn();
      activeHandle = registerPdfPreviewIntegration({ onBeforeOpen });
      const api = activeHandle.api;

      expect(api.canPreview({ fileName: 'manual.pdf' })).toBe(true);
      expect(api.canPreview({ fileName: 'image.png', contentType: 'image/png' })).toBe(false);

      expect(api.open({ fileKey: 'pdf-001', fileName: 'manual.pdf' })).toBe(true);
      expect(onBeforeOpen).toHaveBeenCalledTimes(1);
      expect(api.isOpen()).toBe(true);
      expect(store.get(previewFileKeyAtom)).toBe('pdf-001');
      expect(store.get(previewFileNameAtom)).toBe('manual.pdf');

      // fileName 省略でも開ける
      expect(api.open({ fileKey: 'pdf-002' })).toBe(true);
      expect(store.get(previewFileKeyAtom)).toBe('pdf-002');
      expect(store.get(previewFileNameAtom)).toBeNull();

      api.close();

      expect(api.isOpen()).toBe(false);
      expect(store.get(showDrawerAtom)).toBe(false);
      expect(store.get(previewFileKeyAtom)).toBeNull();
      expect(store.get(previewFileNameAtom)).toBeNull();
    });

    it('不正な引数または onBeforeOpen の例外時は false を返し状態を変更しない', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      activeHandle = registerPdfPreviewIntegration();

      expect(activeHandle.api.open(null as unknown as PdfPreviewOpenParams)).toBe(false);
      expect(activeHandle.api.open('raw-key' as unknown as PdfPreviewOpenParams)).toBe(false);
      expect(activeHandle.api.open({ fileKey: 'bad&key' })).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);

      activeHandle.unregister();
      activeHandle = registerPdfPreviewIntegration({
        onBeforeOpen: () => {
          throw new Error('mount failed');
        },
      });
      expect(activeHandle.api.open({ fileKey: 'pdf-ok' })).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('CustomEvent 連携と重複登録ガード', () => {
    it('open / close イベントが cancelable + preventDefault で受理通知を行う', () => {
      activeHandle = registerPdfPreviewIntegration();

      const openEvent = new CustomEvent(PDF_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: 'pdf-event-1', fileName: 'spec.pdf' },
      });
      expect(window.dispatchEvent(openEvent)).toBe(false);
      expect(openEvent.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(true);

      const invalidOpenEvent = new CustomEvent(PDF_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: '' },
      });
      expect(window.dispatchEvent(invalidOpenEvent)).toBe(true);
      expect(invalidOpenEvent.defaultPrevented).toBe(false);

      const closeEvent = new CustomEvent(PDF_PREVIEW_CLOSE_EVENT, { cancelable: true });
      expect(window.dispatchEvent(closeEvent)).toBe(false);
      expect(closeEvent.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(false);
    });

    it('二重登録時は既存ハンドルを返し unregister で完全に解除される', () => {
      const onBeforeOpen1 = vi.fn();
      const onBeforeOpen2 = vi.fn();

      activeHandle = registerPdfPreviewIntegration({ onBeforeOpen: onBeforeOpen1 });
      const second = registerPdfPreviewIntegration({ onBeforeOpen: onBeforeOpen2 });
      expect(second).toBe(activeHandle);

      window.dispatchEvent(
        new CustomEvent(PDF_PREVIEW_OPEN_EVENT, {
          cancelable: true,
          detail: { fileKey: 'dup-pdf' },
        })
      );
      expect(onBeforeOpen1).toHaveBeenCalledTimes(1);
      expect(onBeforeOpen2).not.toHaveBeenCalled();

      activeHandle.unregister();
      activeHandle = null;
      expect(window[PDF_PREVIEW_GLOBAL_KEY]).toBeUndefined();
    });
  });
});
