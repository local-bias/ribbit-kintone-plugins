import { atom } from '@repo/jotai';
import { atomWithDefault } from '@repo/jotai/utils';
import type { PluginViewField } from '@/schema/plugin-config';
import { pluginConditionAtom } from './plugin';

/**
 * 画面上で表示するフィールドの配列
 * ユーザーが変更した場合はその値を、そうでない場合はプラグイン設定のviewFieldsを返す
 * isEditOnly: true のフィールドは一覧に表示しないため除外する
 */
export const visibleFieldsAtom = atomWithDefault<PluginViewField[]>((get) => {
  const viewFields = get(pluginConditionAtom)?.viewFields ?? [];
  return viewFields.filter((f) => !f.isEditOnly);
});

/**
 * 表示フィールド設定ダイアログの開閉状態
 */
export const isFieldSettingsDialogOpenAtom = atom(false);
