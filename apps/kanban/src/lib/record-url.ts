import { isMobile } from '@konomi-app/kintone-utilities';

/** 表示中のアプリのレコード詳細画面の URL を返す */
export const getRecordUrl = (recordId: string): string =>
  `${location.pathname}show${isMobile() ? '?' : '#'}record=${encodeURIComponent(recordId)}`;
