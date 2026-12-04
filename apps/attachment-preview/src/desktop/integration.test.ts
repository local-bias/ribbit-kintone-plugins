import { store } from '@repo/jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ATTACHMENT_PREVIEW_API_VERSION,
  ATTACHMENT_PREVIEW_CLOSE_EVENT,
  ATTACHMENT_PREVIEW_GLOBAL_KEY,
  ATTACHMENT_PREVIEW_OPEN_EVENT,
  ATTACHMENT_PREVIEW_READY_EVENT,
  type AttachmentPreviewIntegrationHandle,
  type AttachmentPreviewOpenParams,
  type AttachmentPreviewReadyEventDetail,
  isSafeFileKey,
  normalizeOpenParams,
  registerAttachmentPreviewIntegration,
} from './integration';
import {
  previewContentTypeAtom,
  previewFileKeyAtom,
  previewFileNameAtom,
  previewRequestIdAtom,
  showDrawerAtom,
} from './public-state';
import { handleDrawerCloseAtom } from './states/drawer';

describe('attachment-preview integration API', () => {
  let activeHandle: AttachmentPreviewIntegrationHandle | null = null;

  afterEach(() => {
    activeHandle?.unregister();
    activeHandle = null;
    store.set(handleDrawerCloseAtom);
    vi.restoreAllMocks();
  });

  describe('isSafeFileKey / normalizeOpenParams', () => {
    it('有効なパラメータを正規化して返す', () => {
      expect(
        normalizeOpenParams({
          fileKey: '20261203090000A1B2C3-test_key',
          fileName: '  report.pdf  ',
          contentType: '  application/pdf  ',
        })
      ).toEqual({
        fileKey: '20261203090000A1B2C3-test_key',
        fileName: 'report.pdf',
        contentType: 'application/pdf',
      });
    });

    it('空の contentType は省略扱いになる', () => {
      expect(
        normalizeOpenParams({
          fileKey: 'abc-123',
          fileName: 'memo.txt',
          contentType: '   ',
        })
      ).toEqual({
        fileKey: 'abc-123',
        fileName: 'memo.txt',
      });
    });

    it('危険または不正な fileKey を拒否する', () => {
      expect(isSafeFileKey('')).toBe(false);
      expect(isSafeFileKey('   ')).toBe(false);
      expect(isSafeFileKey(' abc')).toBe(false);
      expect(isSafeFileKey('abc&extra=1')).toBe(false);
      expect(isSafeFileKey('abc#frag')).toBe(false);
      expect(isSafeFileKey('abc?x=1')).toBe(false);
      expect(isSafeFileKey('../secret')).toBe(false);
      expect(isSafeFileKey('abc\\def')).toBe(false);
      expect(isSafeFileKey('abc\ndef')).toBe(false);
      expect(isSafeFileKey('abc\x00def')).toBe(false);
      expect(isSafeFileKey(123)).toBe(false);
    });

    it('不正なオブジェクト・型違反・必須欠落を拒否する', () => {
      expect(normalizeOpenParams(null)).toBeNull();
      expect(normalizeOpenParams(undefined)).toBeNull();
      expect(normalizeOpenParams('fileKey')).toBeNull();
      expect(normalizeOpenParams([])).toBeNull();
      expect(normalizeOpenParams({ key: 'old', name: 'old.pdf' })).toBeNull();
      expect(normalizeOpenParams({ fileKey: 'abc', fileName: '   ' })).toBeNull();
      expect(
        normalizeOpenParams({ fileKey: 'abc', fileName: 'a.pdf', contentType: 123 })
      ).toBeNull();
    });
  });

  describe('グローバル API の登録と基本操作', () => {
    it('window に freeze された API を公開し、ready イベントを発火する', () => {
      const readyEvents: AttachmentPreviewReadyEventDetail[] = [];
      const onReady = (event: Event) => {
        readyEvents.push((event as CustomEvent<AttachmentPreviewReadyEventDetail>).detail);
      };
      window.addEventListener(ATTACHMENT_PREVIEW_READY_EVENT, onReady);

      try {
        activeHandle = registerAttachmentPreviewIntegration();
        const api = window[ATTACHMENT_PREVIEW_GLOBAL_KEY];

        expect(api).toBeDefined();
        expect(api).toBe(activeHandle.api);
        expect(api?.version).toBe(ATTACHMENT_PREVIEW_API_VERSION);
        expect(Object.isFrozen(api)).toBe(true);

        const descriptor = Object.getOwnPropertyDescriptor(window, ATTACHMENT_PREVIEW_GLOBAL_KEY);
        expect(descriptor?.writable).toBe(false);
        expect(descriptor?.enumerable).toBe(true);

        expect(readyEvents).toHaveLength(1);
        expect(readyEvents[0]).toEqual({
          version: ATTACHMENT_PREVIEW_API_VERSION,
          api,
        });
      } finally {
        window.removeEventListener(ATTACHMENT_PREVIEW_READY_EVENT, onReady);
      }
    });

    it('open / isOpen / close がストア状態を正しく更新し、世代番号を進める', () => {
      const onBeforeOpen = vi.fn();
      activeHandle = registerAttachmentPreviewIntegration({ onBeforeOpen });
      const api = activeHandle.api;

      expect(api.isOpen()).toBe(false);
      const initialReqId = store.get(previewRequestIdAtom);

      const opened = api.open({
        fileKey: 'file-key-001',
        fileName: 'sample.pdf',
        contentType: 'application/pdf',
      });

      expect(opened).toBe(true);
      expect(onBeforeOpen).toHaveBeenCalledTimes(1);
      expect(api.isOpen()).toBe(true);
      expect(store.get(previewFileKeyAtom)).toBe('file-key-001');
      expect(store.get(previewFileNameAtom)).toBe('sample.pdf');
      expect(store.get(previewContentTypeAtom)).toBe('application/pdf');
      expect(store.get(previewRequestIdAtom)).toBe(initialReqId + 1);

      api.close();

      expect(api.isOpen()).toBe(false);
      expect(store.get(showDrawerAtom)).toBe(false);
      expect(store.get(previewFileKeyAtom)).toBeNull();
      expect(store.get(previewFileNameAtom)).toBeNull();
      expect(store.get(previewContentTypeAtom)).toBeNull();
    });

    it('不正な引数で open() を呼んだ場合は false を返し状態を変更しない', () => {
      const onBeforeOpen = vi.fn();
      activeHandle = registerAttachmentPreviewIntegration({ onBeforeOpen });
      const api = activeHandle.api;

      expect(api.open(null as unknown as AttachmentPreviewOpenParams)).toBe(false);
      expect(api.open({ fileKey: '', fileName: 'test.pdf' })).toBe(false);
      expect(api.open({ fileKey: 'bad&key', fileName: 'test.pdf' })).toBe(false);
      expect(api.open({ fileKey: 'ok-key', fileName: '' })).toBe(false);
      expect(onBeforeOpen).not.toHaveBeenCalled();
      expect(api.isOpen()).toBe(false);
    });

    it('onBeforeOpen が例外を投げた場合は false を返しドロワーを開かない', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      activeHandle = registerAttachmentPreviewIntegration({
        onBeforeOpen: () => {
          throw new Error('mount failed');
        },
      });

      const opened = activeHandle.api.open({ fileKey: 'ok-key', fileName: 'test.pdf' });

      expect(opened).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(1);
    });

    it('canPreview と getPreviewKind が対応判定・種別判定を安全に行う', () => {
      activeHandle = registerAttachmentPreviewIntegration();
      const api = activeHandle.api;

      expect(api.canPreview({ fileName: 'photo.png' })).toBe(true);
      expect(api.getPreviewKind({ fileName: 'photo.png' })).toBe('image');

      expect(api.canPreview({ fileName: 'noext', contentType: 'application/pdf' })).toBe(true);
      expect(api.getPreviewKind({ fileName: 'noext', contentType: 'application/pdf' })).toBe('pdf');

      expect(api.canPreview({ fileName: 'archive.bin' })).toBe(false);
      expect(api.getPreviewKind({ fileName: 'archive.bin' })).toBe('unsupported');

      // 不正入力でも例外を投げない
      expect(api.canPreview(null as unknown as { fileName: string })).toBe(false);
      expect(api.getPreviewKind({ fileName: '', contentType: 123 as unknown as string })).toBe(
        'unsupported'
      );
    });
  });

  describe('CustomEvent 連携', () => {
    it('有効な open イベントを受理すると preventDefault() が呼ばれプレビューが開く', () => {
      activeHandle = registerAttachmentPreviewIntegration();

      const event = new CustomEvent(ATTACHMENT_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: {
          fileKey: 'event-file-key',
          fileName: 'notes.md',
          contentType: 'text/markdown',
        },
      });
      const notCanceled = window.dispatchEvent(event);

      expect(notCanceled).toBe(false);
      expect(event.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(true);
      expect(store.get(previewFileKeyAtom)).toBe('event-file-key');
      expect(store.get(previewFileNameAtom)).toBe('notes.md');
    });

    it('不正な detail の open イベントは受理されず defaultPrevented は false のまま', () => {
      activeHandle = registerAttachmentPreviewIntegration();

      const event = new CustomEvent(ATTACHMENT_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: '', fileName: 'notes.md' },
      });
      const notCanceled = window.dispatchEvent(event);

      expect(notCanceled).toBe(true);
      expect(event.defaultPrevented).toBe(false);
      expect(activeHandle.api.isOpen()).toBe(false);
    });

    it('close イベントを受理するとプレビューが閉じ preventDefault() が呼ばれる', () => {
      activeHandle = registerAttachmentPreviewIntegration();
      activeHandle.api.open({ fileKey: 'k1', fileName: 'a.txt' });
      expect(activeHandle.api.isOpen()).toBe(true);

      const closeEvent = new CustomEvent(ATTACHMENT_PREVIEW_CLOSE_EVENT, { cancelable: true });
      const notCanceled = window.dispatchEvent(closeEvent);

      expect(notCanceled).toBe(false);
      expect(closeEvent.defaultPrevented).toBe(true);
      expect(activeHandle.api.isOpen()).toBe(false);
    });
  });

  describe('重複登録ガードとクリーンアップ', () => {
    it('同一 window への二重登録は既存ハンドルを返し、リスナーが重複実行されない', () => {
      const onBeforeOpen1 = vi.fn();
      const onBeforeOpen2 = vi.fn();
      activeHandle = registerAttachmentPreviewIntegration({ onBeforeOpen: onBeforeOpen1 });
      const secondHandle = registerAttachmentPreviewIntegration({ onBeforeOpen: onBeforeOpen2 });

      expect(secondHandle).toBe(activeHandle);

      window.dispatchEvent(
        new CustomEvent(ATTACHMENT_PREVIEW_OPEN_EVENT, {
          cancelable: true,
          detail: { fileKey: 'dup-check', fileName: 'doc.pdf' },
        })
      );

      expect(onBeforeOpen1).toHaveBeenCalledTimes(1);
      expect(onBeforeOpen2).not.toHaveBeenCalled();
    });

    it('unregister() 後はグローバル API とイベントリスナーが解除され再登録できる', () => {
      const handle1 = registerAttachmentPreviewIntegration();
      handle1.unregister();

      expect(window[ATTACHMENT_PREVIEW_GLOBAL_KEY]).toBeUndefined();

      const event = new CustomEvent(ATTACHMENT_PREVIEW_OPEN_EVENT, {
        cancelable: true,
        detail: { fileKey: 'after-unregister', fileName: 'a.txt' },
      });
      window.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);

      activeHandle = registerAttachmentPreviewIntegration();
      expect(window[ATTACHMENT_PREVIEW_GLOBAL_KEY]).toBe(activeHandle.api);
    });
  });
});
