import { rbToast } from '@repo/design-system';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { createTemplateApp, type ProvisionError } from '@/lib/template-app-provisioner';
import {
  buildAutoMappingPatch,
  buildFreshStandardTemplateAppConfig,
} from '@/lib/template-app-schema';
import {
  allAppsRefreshCountAtom,
  templateAppFieldsRefreshCountAtom,
  templateAppFieldsResultAtom,
  templateListRefreshCountAtom,
} from './kintone';
import {
  type CreatedTemplateAppInfo,
  createdTemplateAppAtom,
  provisioningTemplateAppAtom,
  provisionTemplateAppErrorAtom,
  selectTemplateAppAtom,
  templateAppConfigAtom,
  templateAppIdAtom,
} from './plugin';

export {
  type CreatedTemplateAppInfo,
  createdTemplateAppAtom,
  provisioningTemplateAppAtom,
  provisionTemplateAppErrorAtom,
};

/** アプリ切替時の非同期自動割り当てで古い応答が最新状態を上書きしないための連番 */
const selectRequestIdAtom = atom(0);

const formatProvisionError = (error: ProvisionError): string => {
  const base =
    error.kind === 'permission'
      ? t('config.common.templateApp.provision.error.permission')
      : error.kind === 'space-unavailable'
        ? t('config.common.templateApp.provision.error.space')
        : error.kind === 'conflict'
          ? t('config.common.templateApp.provision.error.conflict')
          : error.kind === 'timeout'
            ? t('config.common.templateApp.provision.error.timeout')
            : error.kind === 'deploy-failed'
              ? t('config.common.templateApp.provision.error.deploy')
              : t('config.common.templateApp.provision.error.unknown');
  const withCreated = error.createdAppId
    ? `${base} ${t('config.common.templateApp.provision.error.createdAppNote', error.createdAppId)}`
    : base;
  return error.detail ? `${withCreated} (${error.detail})` : withCreated;
};

/**
 * テンプレート管理アプリを選択し、標準フィールドコード・型が一致する項目を自動で割り当てます
 */
export const selectTemplateAppWithAutoMapAtom = atom(null, async (get, set, nextAppId: string) => {
  if (get(provisioningTemplateAppAtom)) {
    return;
  }
  const prev = get(templateAppConfigAtom);
  if (nextAppId === prev.appId) {
    return;
  }

  const requestId = get(selectRequestIdAtom) + 1;
  set(selectRequestIdAtom, requestId);
  set(provisionTemplateAppErrorAtom, null);
  set(selectTemplateAppAtom, nextAppId);

  if (get(createdTemplateAppAtom)?.appId !== nextAppId) {
    set(createdTemplateAppAtom, null);
  }

  const trimmedAppId = nextAppId.trim();
  if (trimmedAppId === '') {
    return;
  }

  const fieldsResult = await get(templateAppFieldsResultAtom);
  if (
    get(selectRequestIdAtom) !== requestId ||
    get(templateAppIdAtom) !== trimmedAppId ||
    fieldsResult.error
  ) {
    return;
  }

  const current = get(templateAppConfigAtom);
  const patch = buildAutoMappingPatch(current, Object.values(fieldsResult.properties));
  const mappedCount = Object.keys(patch).length;
  if (mappedCount > 0) {
    set(templateAppConfigAtom, { ...current, ...patch });
    rbToast.info(t('config.common.templateApp.provision.autoMapped', String(mappedCount)));
  }
});

/**
 * kintone REST API でテンプレート管理アプリを自動作成し、標準フィールドの割り当てまで完了します
 */
export const provisionTemplateAppAtom = atom(null, async (get, set, params: { name: string }) => {
  if (get(provisioningTemplateAppAtom)) return false;
  const trimmed = params.name.trim();
  if (trimmed === '') return false;

  set(selectRequestIdAtom, (id) => id + 1);
  set(provisioningTemplateAppAtom, true);
  set(provisionTemplateAppErrorAtom, null);
  try {
    const result = await createTemplateApp({
      name: trimmed,
      guestSpaceId: GUEST_SPACE_ID,
    });
    if (result.status === 'error') {
      const message = formatProvisionError(result.error);
      set(provisionTemplateAppErrorAtom, message);
      rbToast.error(message);
      return false;
    }

    set(templateAppConfigAtom, buildFreshStandardTemplateAppConfig(result.appId, result.fields));
    set(allAppsRefreshCountAtom, (c) => c + 1);
    set(templateAppFieldsRefreshCountAtom, (c) => c + 1);
    set(templateListRefreshCountAtom, (c) => c + 1);
    set(createdTemplateAppAtom, {
      appId: result.appId,
      spaceId: result.spaceId,
      name: trimmed,
    });
    rbToast.success(t('config.common.templateApp.provision.created', result.appId));
    return true;
  } finally {
    set(provisioningTemplateAppAtom, false);
  }
});
