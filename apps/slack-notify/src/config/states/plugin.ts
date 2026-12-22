import { rbToast } from '@repo/design-system';
import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import { isTokenRegistered, planTokenSave, registerToken } from '@/lib/proxy';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';

/**
 * Bot トークンの一時入力欄（メモリのみ。プラグイン設定 JSON には保存しない）
 */
export const tokenInputAtom = atom('');

/** プロキシ設定に Bot トークンが登録済みかどうか */
export const tokenRegisteredAtom = atom(isTokenRegistered());

export const {
  pluginConfigAtom,
  configErrorAtom,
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
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  enableCommonCondition: true,
  beforeSave: async ({ get, set, pluginConfig }) => {
    const plan = planTokenSave({
      tokenInput: get(tokenInputAtom),
      tokenRegistered: get(tokenRegisteredAtom),
      conditions: pluginConfig.conditions,
    });
    if (!plan.ok) {
      const message =
        plan.reason === 'tokenRequired'
          ? t('config.save.tokenRequired')
          : plan.reason === 'invalidToken'
            ? t('config.save.invalidToken')
            : t('config.save.invalidChannel', plan.labels.join(', '));
      rbToast.error(message);
      throw new Error(message);
    }
    if (plan.action === 'register') {
      try {
        await registerToken(plan.headers);
      } catch {
        rbToast.error(t('config.save.proxyFailed'));
        throw new Error(t('config.save.proxyFailed'));
      }
      set(tokenInputAtom, '');
      set(tokenRegisteredAtom, true);
    }
  },
});
