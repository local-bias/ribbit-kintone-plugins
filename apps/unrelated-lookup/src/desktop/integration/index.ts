import { lookupDesktopEdition } from '#edition-desktop';
import { getCurrentRecord } from '@konomi-app/kintone-utilities';
import { PLUGIN_ID } from '@/lib/global';
import { store } from '@/lib/store';
import { embeddingSingleMode } from '../embedding-lookup-button/single-mode';
import { onFieldChange as onSingleModeFieldChange } from '../on-field-change/single-mode';
import { singleTypePluginConditionsAtom, subtableTypePluginConditionsAtom } from '../states';

declare global {
  interface WindowOrWorkerGlobalScope {
    __ribbit?: {
      [key: string]: any; // または必要な具体的なプロパティ型
    };
  }
}

self.__ribbit ??= {};
const global = self.__ribbit;

global[PLUGIN_ID] = global[PLUGIN_ID] || {
  onFieldChange: () => {
    const singleModeCondition = store.get(singleTypePluginConditionsAtom);
    const subtableModeCondition = store.get(subtableTypePluginConditionsAtom);
    const current = getCurrentRecord();
    if (!current?.record) {
      console.error(`[${PLUGIN_ID}] current record is not found`);
      return;
    }

    for (const condition of singleModeCondition) {
      onSingleModeFieldChange({ condition, record: current.record });
    }
    for (const condition of subtableModeCondition) {
      lookupDesktopEdition.onInsubtableFieldChange({ condition, record: current.record });
    }

    console.log(`[${PLUGIN_ID}] ✨ Field change event is registered`);
  },
  refresh: () => {
    const singleTypeConditions = store.get(singleTypePluginConditionsAtom);
    const subtableTypeConditions = store.get(subtableTypePluginConditionsAtom);
    const current = getCurrentRecord();
    if (!current?.record) {
      console.error(`[${PLUGIN_ID}] current record is not found`);
      return;
    }

    for (const condition of singleTypeConditions) {
      embeddingSingleMode({ condition, record: current.record });
    }
    for (const condition of subtableTypeConditions) {
      lookupDesktopEdition.embeddingSubtableMode({ condition, record: current.record });
    }

    console.log(`[${PLUGIN_ID}] ✨ Refreshed`);
  },
};

self.__ribbit = global;
