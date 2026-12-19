import {
  getAppId as utilsGetAppId,
  isMobile as utilsIsMobile,
} from '@konomi-app/kintone-utilities';

/** 実行されている環境がモバイル端末である場合は True を返却します */
export const isMobile = (eventType?: string): boolean => utilsIsMobile(eventType);

/** モバイル対応 `kintone.app` */
export const getApp = (eventType?: string): typeof kintone.mobile.app | typeof kintone.app =>
  isMobile(eventType) ? kintone.mobile.app : kintone.app;

/** モバイル対応 `kintone.app.getId()` */
export const getAppId = (): number | null => utilsGetAppId();
