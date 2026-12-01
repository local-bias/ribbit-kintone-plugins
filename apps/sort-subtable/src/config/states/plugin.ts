import { onFileLoad, storeStorage } from '@konomi-app/kintone-utilities';
import { handleLoadingEndAtom, handleLoadingStartAtom } from '@repo/jotai';
import { saveAsJson } from '@repo/utils';
import { produce } from 'immer';
import { atom } from 'jotai';
import { enqueueSnackbar } from 'notistack';
import type { ChangeEvent, ReactNode, SetStateAction } from 'react';
import { t } from '@/lib/i18n';
import { createConfig, restorePluginConfig } from '@/lib/plugin';
import { PLUGIN_NAME } from '@/lib/static';

export const storageAtom = atom<kintone.plugin.Storage>(restorePluginConfig());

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

export const handlePluginConfigResetAtom = atom(null, (_, set) => {
  set(storageAtom, createConfig());
  enqueueSnackbar(t('common.config.toast.reset'), { variant: 'success' });
});

export const updatePluginConfig = atom(null, async (get, set, actionComponent?: ReactNode) => {
  try {
    set(handleLoadingStartAtom);
    const storage = get(storageAtom);
    await new Promise<void>((resolve) => {
      storeStorage(storage, () => resolve());
    });
    enqueueSnackbar(t('common.config.toast.save'), {
      variant: 'success',
      ...(actionComponent ? { action: actionComponent } : {}),
    });
  } finally {
    set(handleLoadingEndAtom);
  }
});

export const importPluginConfigAtom = atom(
  null,
  async (_, set, event: ChangeEvent<HTMLInputElement>) => {
    const { files } = event.target;
    if (!files?.length) {
      return;
    }
    try {
      set(handleLoadingStartAtom);
      const [file] = Array.from(files);
      if (!file) {
        return;
      }
      const fileEvent = await onFileLoad(file);
      const text = (fileEvent.target?.result ?? '') as string;
      const parsed: unknown = JSON.parse(text);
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
      set(storageAtom, {
        ignoreFields: ignoreFields.length > 0 ? ignoreFields : [''],
      });
      enqueueSnackbar(t('common.config.toast.import'), { variant: 'success' });
    } catch (error) {
      enqueueSnackbar(t('common.config.error.import'), { variant: 'error' });
      console.error(error);
    } finally {
      event.target.value = '';
      set(handleLoadingEndAtom);
    }
  }
);

export const exportPluginConfigAtom = atom(null, (get, set) => {
  try {
    set(handleLoadingStartAtom);
    const storage = get(storageAtom);
    saveAsJson(storage, `${PLUGIN_NAME}-config.json`);
    enqueueSnackbar(t('common.config.toast.export'), { variant: 'success' });
  } catch (error) {
    enqueueSnackbar(t('common.config.error.export'), { variant: 'error' });
    throw error;
  } finally {
    set(handleLoadingEndAtom);
  }
});
