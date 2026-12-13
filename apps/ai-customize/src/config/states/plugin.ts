import { createDesignSystemNotifier } from '@repo/design-system';
import { createPluginConfigStoreBase } from '@repo/plugin/store';
import { atom } from 'jotai';
import { restorePluginConfig } from '@/lib/config-restore';
import { PLUGIN_NAME } from '@/lib/constants';
import { withConversationFields } from '@/lib/conversation-fields';
import { t } from '@/lib/i18n';
import { createCommonConfig, createConfig, migrateConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginCommonConfig, PluginConfig } from '@/schema/plugin-config';

const notifier = createDesignSystemNotifier({
  saveDescription: t('common.config.toast.save.description'),
  returnLabel: t('common.config.button.return'),
  saveWithReturnAction: true,
});

export const {
  pluginConfigAtom,
  handlePluginConfigResetAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
  commonConfigAtom,
  getCommonPropertyAtom,
} = createPluginConfigStoreBase<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  beforeExport: (config) => ({ ...config, common: { ...config.common, conversationFields: [] } }),
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
  notifier,
});

type CommonPropertyAtoms = {
  [K in keyof PluginCommonConfig]: ReturnType<typeof getCommonPropertyAtom<K>>;
};

/**
 * 共通設定の各項目のatom
 *
 * コンポーネントの中で`getCommonPropertyAtom`を呼ぶと描画のたびに別のatomになるため、
 * 読み込み時に一度だけ作る
 */
export const commonPropertyAtoms = Object.fromEntries(
  (Object.keys(createCommonConfig()) as (keyof PluginCommonConfig)[]).map((key) => [
    key,
    getCommonPropertyAtom(key),
  ])
) as CommonPropertyAtoms;

// インポート・初期化で変化しない保存済み設定を基準にする。
export const persistedCommonAtom = atom(restorePluginConfig().common);
export const commonForSaveAtom = atom((get) =>
  withConversationFields(get(persistedCommonAtom), get(commonConfigAtom))
);
