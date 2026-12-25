import { createDesignSystemSinglePluginConfigStore } from '@repo/plugin/design-system';
import { produce } from 'immer';
import { atom } from 'jotai';
import type { SetStateAction } from 'react';
import { PLUGIN_NAME } from '@/lib/constants';
import { t } from '@/lib/i18n';
import { createConfig, restorePluginConfig } from '@/lib/plugin';

const migrateImportedConfig = (parsed: unknown): kintone.plugin.Storage => {
  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    Array.isArray(parsed) ||
    !('ignoreFields' in parsed) ||
    !Array.isArray(parsed.ignoreFields) ||
    !parsed.ignoreFields.every((field): field is string => typeof field === 'string')
  ) {
    throw new Error('Invalid plugin config format');
  }
  const ignoreFields = parsed.ignoreFields;
  return {
    ignoreFields: ignoreFields.length > 0 ? ignoreFields : [''],
  };
};

export const {
  pluginConfigAtom: storageAtom,
  handlePluginConfigResetAtom,
  updatePluginConfig,
  importPluginConfigAtom,
  exportPluginConfigAtom,
} = createDesignSystemSinglePluginConfigStore<kintone.plugin.Storage>({
  restorePluginConfig,
  createConfig,
  migrateConfig: migrateImportedConfig,
  t,
  pluginName: PLUGIN_NAME,
});

export const ignoreFieldsAtom = atom(
  (get) => get(storageAtom).ignoreFields,
  (get, set, newValue: SetStateAction<string[]>) => {
    const current = get(storageAtom);
    const nextIgnoreFields =
      typeof newValue === 'function' ? newValue(current.ignoreFields) : newValue;
    set(storageAtom, {
      ...current,
      ignoreFields: nextIgnoreFields,
    });
  }
);

export const handleFieldChangeAtom = atom(
  null,
  (_, set, params: { rowIndex: number; value: string }) => {
    set(ignoreFieldsAtom, (current) =>
      produce(current, (draft) => {
        draft[params.rowIndex] = params.value;
      })
    );
  }
);

export const handleAddFieldAtom = atom(null, (_, set, rowIndex: number) => {
  set(ignoreFieldsAtom, (current) =>
    produce(current, (draft) => {
      draft.splice(rowIndex + 1, 0, '');
    })
  );
});

export const handleRemoveFieldAtom = atom(null, (_, set, rowIndex: number) => {
  set(ignoreFieldsAtom, (current) =>
    produce(current, (draft) => {
      if (draft.length <= 1) {
        return;
      }
      draft.splice(rowIndex, 1);
    })
  );
});
