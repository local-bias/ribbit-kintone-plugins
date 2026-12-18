import {
  getAppId,
  getCurrentRecord,
  getSpaceElement,
  isMobile,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import type { RecordLike } from '@/lib/template-engine';

export const isMobileEventType = (eventType: string): boolean => eventType.startsWith('mobile.');

/**
 * PC・モバイルの画面種別に応じたヘッダースペース要素を取得する。
 * PC の作成・編集画面など kintone 標準のヘッダースペースが無い画面では null を返す。
 */
export const resolveHeaderSpaceElement = (eventType: string): HTMLElement | null => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      return kintone.mobile.app.getHeaderSpaceElement();
    }

    if (eventType.includes('.index.')) {
      return kintone.app.getHeaderMenuSpaceElement() ?? kintone.app.getHeaderSpaceElement();
    }
    if (eventType.includes('.detail.')) {
      return kintone.app.record.getHeaderMenuSpaceElement();
    }
    // PC の create.show / edit.show では getHeaderMenuSpaceElement が null の場合がある
    return kintone.app.record.getHeaderMenuSpaceElement();
  } catch {
    return null;
  }
};

/**
 * PC・モバイル双方に対応してスペースフィールド要素を取得する。
 */
export const resolveSpaceElement = (eventType: string, spaceId: string): HTMLElement | null => {
  const trimmed = spaceId.trim();
  if (!trimmed) return null;
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      return kintone.mobile.app.record.getSpaceElement(trimmed);
    }
    return getSpaceElement(trimmed);
  } catch {
    return null;
  }
};

/**
 * 現在のアプリIDを文字列で取得する（イベントの appId 優先）。
 */
export const resolveAppId = (eventAppId?: number | string): string => {
  if (eventAppId !== undefined && eventAppId !== null && String(eventAppId).trim() !== '') {
    return String(eventAppId);
  }
  const id = getAppId();
  return id !== null ? String(id) : '';
};

/**
 * 現在表示中のレコードを取得する（PC・モバイル自動対応）。
 */
export const readCurrentRecordSafe = (eventType: string): RecordLike | null => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      const mobileRecord = kintone.mobile.app.record.get();
      return (mobileRecord?.record as unknown as RecordLike) ?? null;
    }
    const current = getCurrentRecord();
    return (current?.record as unknown as RecordLike) ?? null;
  } catch {
    return null;
  }
};

/**
 * 現在表示中のレコードへ値を反映する（PC・モバイル自動対応）。
 */
export const writeCurrentRecordSafe = (eventType: string, record: RecordLike): boolean => {
  try {
    if (isMobileEventType(eventType) || isMobile(eventType)) {
      kintone.mobile.app.record.set({ record });
      return true;
    }
    setCurrentRecord({ record });
    return true;
  } catch {
    return false;
  }
};
