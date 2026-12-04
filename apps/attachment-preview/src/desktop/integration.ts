import { store } from '@repo/jotai';
import {
  getPluginIntegrationEventName,
  isSafeKintoneFileKey,
  type KintoneFileTargetParams,
  normalizeKintoneFileParams,
  normalizeKintoneFileTargetParams,
  type PluginIntegrationHandle,
  type PluginIntegrationReadyEventDetail,
  type PluginIntegrationTarget,
  registerPluginIntegration,
} from '@repo/plugin';
import { isDev } from '@/lib/global';
import { type PreviewKind, getPreviewKind as resolvePreviewKind } from '@/lib/preview';
import { showDrawerAtom } from './public-state';
import {
  handleDrawerCloseAtom,
  handleDrawerOpenAtom,
  type OpenPreviewParams,
} from './states/drawer';

const PLUGIN_KEY = 'attachment-preview' as const;

/** 公開 API のバージョン */
export const ATTACHMENT_PREVIEW_API_VERSION = 1 as const;

/** `window` に公開するグローバルプロパティ名 */
export const ATTACHMENT_PREVIEW_GLOBAL_KEY = 'ribbitKintoneAttachmentPreview' as const;

/** プレビューを開くための CustomEvent 名 */
export const ATTACHMENT_PREVIEW_OPEN_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'open');

/** プレビューを閉じるための CustomEvent 名 */
export const ATTACHMENT_PREVIEW_CLOSE_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'close');

/** 外部連携 API の準備完了を通知する CustomEvent 名 */
export const ATTACHMENT_PREVIEW_READY_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'ready');

/** プレビューを開く際に指定するパラメータ */
export type AttachmentPreviewOpenParams = OpenPreviewParams;

/** プレビュー対応可否や種別を問い合わせる際のパラメータ */
export type AttachmentPreviewTargetParams = KintoneFileTargetParams;

/** 外部スクリプト・他プラグイン向け公開 API */
export type AttachmentPreviewApi = Readonly<{
  version: typeof ATTACHMENT_PREVIEW_API_VERSION;
  open: (params: AttachmentPreviewOpenParams) => boolean;
  close: () => void;
  isOpen: () => boolean;
  canPreview: (params: AttachmentPreviewTargetParams) => boolean;
  getPreviewKind: (params: AttachmentPreviewTargetParams) => PreviewKind;
}>;

/** 準備完了イベント (`ready`) の `detail` 型 */
export type AttachmentPreviewReadyEventDetail =
  PluginIntegrationReadyEventDetail<AttachmentPreviewApi>;

export type AttachmentPreviewIntegrationHandle = PluginIntegrationHandle<AttachmentPreviewApi>;

export type RegisterAttachmentPreviewIntegrationOptions = {
  targetWindow?: PluginIntegrationTarget;
  onBeforeOpen?: () => void;
};

declare global {
  interface Window {
    [ATTACHMENT_PREVIEW_GLOBAL_KEY]?: AttachmentPreviewApi;
  }
}

export const isSafeFileKey = isSafeKintoneFileKey;
export const normalizeOpenParams = normalizeKintoneFileParams;
export const normalizeTargetParams = normalizeKintoneFileTargetParams;

/**
 * 外部スクリプト・他プラグインからプレビューを利用できるよう、
 * グローバル API と CustomEvent リスナーを登録します。
 */
export function registerAttachmentPreviewIntegration(
  options: RegisterAttachmentPreviewIntegrationOptions = {}
): AttachmentPreviewIntegrationHandle {
  const { targetWindow, onBeforeOpen } = options;

  const open = (params: AttachmentPreviewOpenParams): boolean => {
    const normalized = normalizeOpenParams(params);
    if (!normalized) {
      if (isDev) {
        console.warn('[attachment-preview] Invalid open parameters:', params);
      }
      return false;
    }

    if (onBeforeOpen) {
      try {
        onBeforeOpen();
      } catch (error) {
        console.error('[attachment-preview] Failed to prepare preview drawer:', error);
        return false;
      }
    }

    store.set(handleDrawerOpenAtom, normalized);
    return true;
  };

  const close = (): void => {
    store.set(handleDrawerCloseAtom);
  };

  const isOpen = (): boolean => {
    return store.get(showDrawerAtom);
  };

  const getPreviewKind = (params: AttachmentPreviewTargetParams): PreviewKind => {
    const normalized = normalizeTargetParams(params);
    if (!normalized) {
      return 'unsupported';
    }
    return resolvePreviewKind(normalized.fileName, normalized.contentType);
  };

  const canPreview = (params: AttachmentPreviewTargetParams): boolean => {
    return getPreviewKind(params) !== 'unsupported';
  };

  return registerPluginIntegration<AttachmentPreviewApi>({
    pluginKey: PLUGIN_KEY,
    globalKey: ATTACHMENT_PREVIEW_GLOBAL_KEY,
    targetWindow,
    debug: isDev,
    api: {
      version: ATTACHMENT_PREVIEW_API_VERSION,
      open,
      close,
      isOpen,
      canPreview,
      getPreviewKind,
    },
    events: {
      open: (detail) => open(detail as AttachmentPreviewOpenParams),
      close: () => {
        close();
        return true;
      },
    },
  });
}
