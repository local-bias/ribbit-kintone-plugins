import { onFileLoad, storePluginConfig } from '@konomi-app/kintone-utilities';
import { handleLoadingEndAtom, handleLoadingStartAtom, usePluginAtoms } from '@repo/jotai';
import { toast } from '@repo/ui/web-components';
import { saveAsJson } from '@repo/utils';
import { atom } from 'jotai';
import type { ChangeEvent, ReactNode } from 'react';
import invariant from 'tiny-invariant';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { PluginConfig } from '@/schema/plugin-config';

const { config: initialConfig } = restorePluginConfig();

export const pluginConfigAtom = atom<PluginConfig>(initialConfig);

export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(pluginConfigAtom, createConfig());
  toast.success(t('common.config.toast.reset'));
});

export const {
  pluginConditionsAtom,
  hasMultipleConditionsAtom,
  conditionsLengthAtom,
  selectedConditionIdAtom,
  selectedConditionAtom,
  getConditionPropertyAtom,
  commonConfigAtom,
  isConditionIdUnselectedAtom,
  getCommonPropertyAtom,
} = usePluginAtoms(pluginConfigAtom, {
  enableCommonCondition: true,
});

export const handlePluginConditionDeleteAtom = atom(null, (get, set) => {
  const selectedConditionId = get(selectedConditionIdAtom);
  set(pluginConditionsAtom, (prev) =>
    prev.filter((condition) => condition.id !== selectedConditionId)
  );
  set(selectedConditionIdAtom, null);
  toast.success(t('common.config.toast.onConditionDelete'));
});

export const updatePluginConfig = atom(null, (get, set, _actionComponent?: ReactNode) => {
  try {
    set(handleLoadingStartAtom);
    const pluginConfig = get(pluginConfigAtom);
    storePluginConfig(pluginConfig, {
      flatProperties: ['conditions'],
      debug: true,
    });
    toast.success(t('common.config.toast.save'));
  } finally {
    set(handleLoadingEndAtom);
  }
});

/**
 * jsonファイルを読み込み、プラグインの設定情報をインポートします
 */
export const importPluginConfigAtom = atom(
  null,
  async (_, set, event: ChangeEvent<HTMLInputElement>) => {
    try {
      set(handleLoadingStartAtom);
      const { files } = event.target;
      invariant(files?.length, 'ファイルが見つかりませんでした');
      const [file] = Array.from(files);
      const fileEvent = await onFileLoad(file!);
      const text = (fileEvent.target?.result ?? '') as string;
      set(pluginConfigAtom, migrateConfig(JSON.parse(text)));
      toast.success(t('common.config.toast.import'));
    } catch (error) {
      toast.error(t('common.config.error.import'));
      throw error;
    } finally {
      set(handleLoadingEndAtom);
    }
  }
);

/**
 * プラグインの設定情報をjsonファイルとしてエクスポートします
 */
export const exportPluginConfigAtom = atom(null, (get, set) => {
  try {
    set(handleLoadingStartAtom);
    const pluginConfig = get(pluginConfigAtom);
    saveAsJson(pluginConfig, `${PLUGIN_NAME}-config.json`);
    toast.success(t('common.config.toast.export'));
  } catch (error) {
    toast.error(t('common.config.error.export'));
    throw error;
  } finally {
    set(handleLoadingEndAtom);
  }
});
