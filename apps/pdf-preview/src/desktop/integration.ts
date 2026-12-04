import { store } from '@repo/jotai';
import {
  getPluginIntegrationEventName,
  isSafeKintoneFileKey,
  type KintoneFileTargetParams,
  normalizeKintoneFileTargetParams,
  type PluginIntegrationHandle,
  type PluginIntegrationReadyEventDetail,
  type PluginIntegrationTarget,
  registerPluginIntegration,
} from '@repo/plugin';
import { isPdfFileTarget, normalizePdfOpenParams, type PdfPreviewOpenParams } from '@/lib/files';
import { isDev } from '@/lib/global';
import { handleDrawerCloseAtom, handleDrawerOpenAtom, showDrawerAtom } from './public-state';

const PLUGIN_KEY = 'pdf-preview' as const;

/** 公開 API のバージョン */
export const PDF_PREVIEW_API_VERSION = 1 as const;

/** `window` に公開するグローバルプロパティ名 */
export const PDF_PREVIEW_GLOBAL_KEY = 'ribbitKintonePdfPreview' as const;

/** PDF プレビューを開くための CustomEvent 名 */
export const PDF_PREVIEW_OPEN_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'open');

/** PDF プレビューを閉じるための CustomEvent 名 */
export const PDF_PREVIEW_CLOSE_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'close');

/** 外部連携 API の準備完了を通知する CustomEvent 名 */
export const PDF_PREVIEW_READY_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'ready');

export type { PdfPreviewOpenParams };

/** PDF プレビュー対応可否を問い合わせる際のパラメータ */
export type PdfPreviewTargetParams = KintoneFileTargetParams;

/** 外部スクリプト・他プラグイン向け公開 API */
export type PdfPreviewApi = Readonly<{
  version: typeof PDF_PREVIEW_API_VERSION;
  open: (params: PdfPreviewOpenParams) => boolean;
  close: () => void;
  isOpen: () => boolean;
  canPreview: (params: PdfPreviewTargetParams) => boolean;
}>;

/** 準備完了イベント (`ready`) の `detail` 型 */
export type PdfPreviewReadyEventDetail = PluginIntegrationReadyEventDetail<PdfPreviewApi>;

export type PdfPreviewIntegrationHandle = PluginIntegrationHandle<PdfPreviewApi>;

export type RegisterPdfPreviewIntegrationOptions = {
  targetWindow?: PluginIntegrationTarget;
  onBeforeOpen?: () => void;
};

declare global {
  interface Window {
    [PDF_PREVIEW_GLOBAL_KEY]?: PdfPreviewApi;
  }
}

export const isSafeFileKey = isSafeKintoneFileKey;
export const normalizeOpenParams = normalizePdfOpenParams;
export const normalizeTargetParams = normalizeKintoneFileTargetParams;
export { isPdfFileTarget };

/**
 * 外部スクリプト・他プラグインから PDF プレビューを利用できるよう、
 * グローバル API と CustomEvent リスナーを登録します。
 */
export function registerPdfPreviewIntegration(
  options: RegisterPdfPreviewIntegrationOptions = {}
): PdfPreviewIntegrationHandle {
  const { targetWindow, onBeforeOpen } = options;

  const open = (params: PdfPreviewOpenParams): boolean => {
    const normalized = normalizeOpenParams(params);
    if (!normalized) {
      if (isDev) {
        console.warn('[pdf-preview] Invalid open parameters:', params);
      }
      return false;
    }

    if (onBeforeOpen) {
      try {
        onBeforeOpen();
      } catch (error) {
        console.error('[pdf-preview] Failed to prepare preview drawer:', error);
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

  const canPreview = (params: PdfPreviewTargetParams): boolean => {
    return isPdfFileTarget(params);
  };

  return registerPluginIntegration<PdfPreviewApi>({
    pluginKey: PLUGIN_KEY,
    globalKey: PDF_PREVIEW_GLOBAL_KEY,
    targetWindow,
    debug: isDev,
    api: {
      version: PDF_PREVIEW_API_VERSION,
      open,
      close,
      isOpen,
      canPreview,
    },
    events: {
      open: (detail) => open(detail as PdfPreviewOpenParams),
      close: () => {
        close();
        return true;
      },
    },
  });
}
