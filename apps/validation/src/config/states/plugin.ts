import { createDesignSystemPluginConfigStore } from '@repo/plugin/design-system';
import { atom } from 'jotai';
import { focusAtom } from 'jotai-optics';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, migrateConfig, restorePluginConfig } from '@/lib/plugin';
import type { AnyPluginConfig, PluginConfig } from '@/schema/plugin-config';
import { currentAppFieldsAtom } from './kintone';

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
} = createDesignSystemPluginConfigStore<PluginConfig, AnyPluginConfig>({
  restorePluginConfig,
  createConfig,
  migrateConfig,
  t,
  pluginName: PLUGIN_NAME,
});

/** 選択中の条件が対象とするフィールドのプロパティ（フィールド情報未取得の場合は`undefined`） */
export const selectedFieldPropertyAtom = atom(async (get) => {
  const fieldCode = get(getConditionPropertyAtom('fieldCode'));
  const fields = await get(currentAppFieldsAtom);
  return fields.find((field) => field.code === fieldCode);
});

/** 保存エラーの見出し（共通設定） */
export const recordErrorHeadingAtom = getCommonPropertyAtom('recordErrorHeading');

/** CSVインポート共通設定 */
const csvImportConfigAtom = getCommonPropertyAtom('csvImport');
export const csvImportEnabledAtom = focusAtom(csvImportConfigAtom, (o) => o.prop('enabled'));
export const csvImportButtonLabelAtom = focusAtom(csvImportConfigAtom, (o) =>
  o.prop('buttonLabel')
);
