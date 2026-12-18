import type { OverwriteMode, TargetScope } from '@/schema/plugin-config';

const STORAGE_KEY_PREFIX = 'ribbit-record-template:pending';
const PENDING_TTL_MS = 5 * 60 * 1000;

export type PendingTemplateRequest = {
  appId: string;
  templateRecordId: string;
  templateName: string;
  targetScope: TargetScope;
  targetFieldCodes: string[];
  excludeFieldCodes: string[];
  overwriteMode: OverwriteMode;
  createdAt: number;
};

const getStorageKey = (pluginId: string, appId: string): string =>
  `${STORAGE_KEY_PREFIX}:${pluginId}:${appId}`;

/**
 * 一覧画面から新規作成画面へ引き継ぐテンプレート情報を sessionStorage へ保存する。
 */
export const savePendingTemplate = (
  pluginId: string,
  request: Omit<PendingTemplateRequest, 'createdAt'>,
  now: number = Date.now(),
  storage: Storage | null = typeof window !== 'undefined' ? window.sessionStorage : null
): boolean => {
  if (!storage) return false;
  try {
    const payload: PendingTemplateRequest = {
      ...request,
      createdAt: now,
    };
    storage.setItem(getStorageKey(pluginId, request.appId), JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
};

/**
 * 新規作成画面で保留中のテンプレート情報を1回限り取り出す（期限切れや不正値は破棄）。
 */
export const consumePendingTemplate = (
  pluginId: string,
  appId: string,
  now: number = Date.now(),
  storage: Storage | null = typeof window !== 'undefined' ? window.sessionStorage : null
): PendingTemplateRequest | null => {
  if (!storage) return null;
  const key = getStorageKey(pluginId, appId);
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    storage.removeItem(key);

    const parsed = JSON.parse(raw) as Partial<PendingTemplateRequest>;
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      parsed.appId !== appId ||
      typeof parsed.templateRecordId !== 'string' ||
      !parsed.templateRecordId.trim() ||
      typeof parsed.createdAt !== 'number'
    ) {
      return null;
    }
    if (now - parsed.createdAt > PENDING_TTL_MS || now - parsed.createdAt < -60_000) {
      return null;
    }

    return {
      appId: parsed.appId,
      templateRecordId: parsed.templateRecordId,
      templateName: typeof parsed.templateName === 'string' ? parsed.templateName : '',
      targetScope: parsed.targetScope === 'specific' ? 'specific' : 'all',
      targetFieldCodes: Array.isArray(parsed.targetFieldCodes)
        ? parsed.targetFieldCodes.filter((c): c is string => typeof c === 'string')
        : [],
      excludeFieldCodes: Array.isArray(parsed.excludeFieldCodes)
        ? parsed.excludeFieldCodes.filter((c): c is string => typeof c === 'string')
        : [],
      overwriteMode: parsed.overwriteMode === 'emptyOnly' ? 'emptyOnly' : 'overwrite',
      createdAt: parsed.createdAt,
    };
  } catch {
    return null;
  }
};

/**
 * PC / モバイル・通常 / ゲストスペースに対応した新規レコード作成画面の安全な相対URLを構築する。
 */
export const buildNewRecordUrl = (params: {
  appId: string;
  guestSpaceId?: string;
  mobile?: boolean;
}): string | null => {
  const appId = params.appId.trim();
  if (!/^\d+$/.test(appId)) {
    return null;
  }
  const guestSpaceId = params.guestSpaceId?.trim() ?? '';
  if (guestSpaceId && !/^\d+$/.test(guestSpaceId)) {
    return null;
  }
  const mobileSegment = params.mobile ? '/m' : '';
  if (guestSpaceId) {
    return `/k/guest/${guestSpaceId}${mobileSegment}/${appId}/edit`;
  }
  return `/k${mobileSegment}/${appId}/edit`;
};
