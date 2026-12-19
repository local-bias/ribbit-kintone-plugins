import { rbToast } from '@repo/design-system';
import { atom } from 'jotai';
import { GUEST_SPACE_ID } from '@/lib/global';
import { createTemplateApp, type ProvisionError } from '@/lib/template-app-provisioner';
import { autoMapTemplateAppFields } from '@/lib/template-app-schema';
import {
  allAppsRefreshCountAtom,
  templateAppFieldsRefreshCountAtom,
  templateListRefreshCountAtom,
} from './kintone';
import {
  createdTemplateAppAtom,
  provisioningTemplateAppAtom,
  provisionTemplateAppErrorAtom,
  templateAppConfigAtom,
} from './plugin';

const formatProvisionError = (error: ProvisionError): string => {
  switch (error.kind) {
    case 'permission':
      return 'アプリの作成権限が不足しています。Kintone 管理者へ確認するか、手動で作成した既存アプリを選択してください。';
    case 'space-unavailable':
      return 'ゲストスペース情報の取得に失敗しました。既存アプリを手動で選択してください。';
    case 'conflict':
      return 'アプリの作成・更新で競合が発生しました。少し時間を置いてから再度お試しください。';
    case 'deploy-failed':
      return 'アプリの作成後、運用環境への反映に失敗しました。作成されたアプリ設定を確認してください。';
    case 'timeout':
      return 'アプリの反映完了待ちがタイムアウトしました。Kintone のアプリ一覧で作成状況を確認してください。';
    default:
      return `テンプレート管理アプリの作成に失敗しました (${error.detail})`;
  }
};

export const provisionTemplateAppAtom = atom(
  null,
  async (get, set, appName: string): Promise<boolean> => {
    if (get(provisioningTemplateAppAtom)) {
      return false;
    }
    const trimmed = appName.trim();
    if (!trimmed) {
      set(provisionTemplateAppErrorAtom, '作成するアプリ名を入力してください。');
      return false;
    }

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

      const mapped = autoMapTemplateAppFields(result.appId, result.fields);
      set(templateAppConfigAtom, mapped);
      set(createdTemplateAppAtom, {
        appId: result.appId,
        spaceId: result.spaceId,
        name: trimmed,
      });
      set(allAppsRefreshCountAtom, (c) => c + 1);
      set(templateAppFieldsRefreshCountAtom, (c) => c + 1);
      set(templateListRefreshCountAtom, (c) => c + 1);
      rbToast.success(`テンプレート管理アプリ「${trimmed}」(ID: ${result.appId}) を作成しました`);
      return true;
    } finally {
      set(provisioningTemplateAppAtom, false);
    }
  }
);
