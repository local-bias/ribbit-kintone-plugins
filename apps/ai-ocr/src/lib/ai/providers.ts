import { EXTERNAL_PROVIDER_TYPES } from '@repo/ai-proxy/endpoint';

/** 設定画面、設定の復元、接続診断で同じプロバイダー一覧を使う。 */
export const PROVIDER_TYPES = [...EXTERNAL_PROVIDER_TYPES, 'kintone'] as const;
