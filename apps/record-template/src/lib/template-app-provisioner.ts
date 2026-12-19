import {
  classifyProvisionError,
  createKintoneApiRequester,
  type KintoneApiRequester,
  type ProvisionError,
  type ProvisionErrorKind,
  type ProvisionKintoneAppResult,
  provisionKintoneApp,
} from '@repo/plugin';
import {
  TEMPLATE_APP_FIELD_DEFINITIONS,
  toKintoneFormFieldProperties,
} from './template-app-schema';

export type { KintoneApiRequester, ProvisionError, ProvisionErrorKind };
export type CreateTemplateAppResult = ProvisionKintoneAppResult;
export { classifyProvisionError, createKintoneApiRequester };

/**
 * 新しいテンプレート管理アプリを API で自動生成し、標準フィールドを含めて運用環境へ反映します。
 */
export const createTemplateApp = (params: {
  name: string;
  guestSpaceId?: string;
  request?: KintoneApiRequester;
  sleep?: (ms: number) => Promise<void>;
  pollIntervalMs?: number;
  maxPollAttempts?: number;
}): Promise<CreateTemplateAppResult> =>
  provisionKintoneApp({
    ...params,
    properties: toKintoneFormFieldProperties(TEMPLATE_APP_FIELD_DEFINITIONS),
  });
