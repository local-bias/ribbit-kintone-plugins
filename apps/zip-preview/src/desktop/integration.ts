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
import { isZipFileTarget } from '@/lib/files';
import { isDev } from '@/lib/global';
import {
  handleDrawerCloseAtom,
  handleDrawerOpenAtom,
  type OpenZipPreviewParams,
  showDrawerAtom,
} from './states/drawer';

const PLUGIN_KEY = 'zip-preview' as const;

/** 公開 API のバージョン */
export const ZIP_PREVIEW_API_VERSION = 1 as const;

/** `window` に公開するグローバルプロパティ名 */
export const ZIP_PREVIEW_GLOBAL_KEY = 'ribbitKintoneZipPreview' as const;

/** ZIP プレビューを開くための CustomEvent 名 */
export const ZIP_PREVIEW_OPEN_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'open');

/** ZIP プレビューを閉じるための CustomEvent 名 */
export const ZIP_PREVIEW_CLOSE_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'close');

/** 外部連携 API の準備完了を通知する CustomEvent 名 */
export const ZIP_PREVIEW_READY_EVENT = getPluginIntegrationEventName(PLUGIN_KEY, 'ready');

/** ZIP プレビューを開く際に指定するパラメータ */
export type ZipPreviewOpenParams = OpenZipPreviewParams;

/** ZIP プレビュー対応可否を問い合わせる際のパラメータ */
export type ZipPreviewTargetParams = KintoneFileTargetParams;

/** 外部スクリプト・他プラグイン向け公開 API */
export type ZipPreviewApi = Readonly<{
  version: typeof ZIP_PREVIEW_API_VERSION;
  open: (params: ZipPreviewOpenParams) => boolean;
  close: () => void;
  isOpen: () => boolean;
  canPreview: (params: ZipPreviewTargetParams) => boolean;
}>;

/** 準備完了イベント (`ready`) の `detail` 型 */
export type ZipPreviewReadyEventDetail = PluginIntegrationReadyEventDetail<ZipPreviewApi>;

export type ZipPreviewIntegrationHandle = PluginIntegrationHandle<ZipPreviewApi>;

export type RegisterZipPreviewIntegrationOptions = {
  targetWindow?: PluginIntegrationTarget;
  onBeforeOpen?: () => void;
};

declare global {
  interface Window {
    [ZIP_PREVIEW_GLOBAL_KEY]?: ZipPreviewApi;
  }
}

export const isSafeFileKey = isSafeKintoneFileKey;
export const normalizeOpenParams = normalizeKintoneFileParams;
export const normalizeTargetParams = normalizeKintoneFileTargetParams;
export { isZipFileTarget };

/**
 * 外部スクリプト・他プラグインから ZIP プレビューを利用できるよう、
 * グローバル API と CustomEvent リスナーを登録します。
 */
export function registerZipPreviewIntegration(
  options: RegisterZipPreviewIntegrationOptions = {}
): ZipPreviewIntegrationHandle {
  const { targetWindow, onBeforeOpen } = options;

  const open = (params: ZipPreviewOpenParams): boolean => {
    const normalized = normalizeOpenParams(params);
    if (!normalized) {
      if (isDev) {
        console.warn('[zip-preview] Invalid open parameters:', params);
      }
      return false;
    }

    if (onBeforeOpen) {
      try {
        onBeforeOpen();
      } catch (error) {
        console.error('[zip-preview] Failed to prepare preview drawer:', error);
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

  const canPreview = (params: ZipPreviewTargetParams): boolean => {
    return isZipFileTarget(params);
  };

  return registerPluginIntegration<ZipPreviewApi>({
    pluginKey: PLUGIN_KEY,
    globalKey: ZIP_PREVIEW_GLOBAL_KEY,
    targetWindow,
    debug: isDev,
    api: {
      version: ZIP_PREVIEW_API_VERSION,
      open,
      close,
      isOpen,
      canPreview,
    },
    events: {
      open: (detail) => open(detail as ZipPreviewOpenParams),
      close: () => {
        close();
        return true;
      },
    },
  });
}
