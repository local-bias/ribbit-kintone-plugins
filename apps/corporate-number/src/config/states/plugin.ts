import { createToastPluginConfigStore } from '@repo/plugin/react/toast';
import { atom } from 'jotai';
import { readProxyConfig, saveProxyConfig } from '@/lib/browser';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { normalizeCustomBaseUrl } from '@/lib/nta';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig, error: configError } = restorePluginConfig();

export const configErrorAtom = atom<Error | null>(configError ?? null);

/**
 * カスタムプロキシ認証ヘッダー値（平文の PluginConfig には含めず setProxyConfig へ秘匿保存する）。
 */
export const customProxyAuthHeaderValueAtom = atom<string>('');

/**
 * 保存済みのカスタムプロキシ認証ヘッダーを明示的に削除するチェック状態。
 */
export const clearProxyAuthHeaderAtom = atom<boolean>(false);

function extractSavedProxyUrls(common: PluginConfig['common']): string[] {
  const urls = new Set<string>();
  for (const raw of [common.customCorporateApiBaseUrl, common.customInvoiceApiBaseUrl]) {
    try {
      const normalized = normalizeCustomBaseUrl(raw);
      if (normalized) {
        urls.add(normalized);
      }
    } catch {
      // 過去設定の破損URLは無視する
    }
  }
  return Array.from(urls);
}

/**
 * kintone に保存済みのカスタムプロキシ URL 一覧（旧 URL のクリーンアップ判定に使用）。
 */
export const persistedProxyUrlsAtom = atom<string[]>(extractSavedProxyUrls(initialConfig.common));

/**
 * 既存の setProxyConfig に認証ヘッダーが保存されているかを確認するヘルパー。
 */
export const hasSavedProxyAuthHeader = (urls: readonly string[]): boolean => {
  for (const url of urls) {
    const existing = readProxyConfig(url, 'GET');
    if (existing?.headers && Object.keys(existing.headers).length > 0) {
      return true;
    }
  }
  return false;
};

export const {
  pluginConfigAtom,
  handlePluginConfigResetAtom,
  handlePluginConditionDeleteAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  commonConfigAtom,
  isConditionIdUnselectedAtom,
  getCommonPropertyAtom,
} = createToastPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig: () => initialConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  saveWithReturnAction: true,
  beforeSave: async ({ get, set, pluginConfig }) => {
    // 1. カスタムベース URL の形式・https スキーム検証（不正時は通常設定の保存自体を中断）
    const normalizedCorporateUrl = normalizeCustomBaseUrl(
      pluginConfig.common.customCorporateApiBaseUrl
    );
    const normalizedInvoiceUrl = normalizeCustomBaseUrl(
      pluginConfig.common.customInvoiceApiBaseUrl
    );

    const nextTargetUrls = Array.from(
      new Set([normalizedCorporateUrl, normalizedInvoiceUrl].filter((u): u is string => Boolean(u)))
    );
    const prevTargetUrls = get(persistedProxyUrlsAtom);
    const headerName = pluginConfig.common.customProxyAuthHeaderName.trim();
    const headerValue = get(customProxyAuthHeaderValueAtom).trim();
    const shouldClear = get(clearProxyAuthHeaderAtom);

    if (headerValue && !headerName) {
      throw new Error('カスタムプロキシ認証ヘッダー名を入力してください。');
    }

    const registeredUrls: string[] = [];

    try {
      if (shouldClear || !headerName) {
        // 削除指定またはヘッダー名未指定時は、新旧すべてのカスタム URL から秘匿ヘッダーを除去する
        const allUrls = Array.from(new Set([...prevTargetUrls, ...nextTargetUrls]));
        for (const url of allUrls) {
          await saveProxyConfig(url, 'GET', {}, {});
        }
      } else if (headerValue) {
        // 新しい認証ヘッダー値を対象 URL へ秘匿登録し、不要になった旧 URL をクリアする
        for (const url of nextTargetUrls) {
          await saveProxyConfig(url, 'GET', { [headerName]: headerValue }, {});
          registeredUrls.push(url);
        }
        const removedUrls = prevTargetUrls.filter((u) => !nextTargetUrls.includes(u));
        for (const url of removedUrls) {
          await saveProxyConfig(url, 'GET', {}, {});
        }
      } else {
        // ヘッダー値未入力で URL だけ変更・削除された場合は、不要になった旧 URL の残留設定をクリアする
        const removedUrls = prevTargetUrls.filter((u) => !nextTargetUrls.includes(u));
        for (const url of removedUrls) {
          await saveProxyConfig(url, 'GET', {}, {});
        }
      }
    } catch {
      // 例外内容に認証ヘッダーが含まれる可能性を避け、新規登録分をロールバックした上で汎用メッセージを投げる
      for (const url of registeredUrls) {
        await saveProxyConfig(url, 'GET', {}, {}).catch(() => {});
      }
      throw new Error(
        'カスタムプロキシ認証ヘッダーの保存に失敗しました。URLと権限を確認してください。'
      );
    }

    set(persistedProxyUrlsAtom, nextTargetUrls);
    set(customProxyAuthHeaderValueAtom, '');
    set(clearProxyAuthHeaderAtom, false);
  },
});
