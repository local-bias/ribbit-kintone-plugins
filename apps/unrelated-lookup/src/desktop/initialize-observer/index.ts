import { lookupDesktopEdition } from '#edition-desktop';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { singleTypePluginConditionsAtom, subtableTypePluginConditionsAtom } from '@/desktop/states';
import { manager } from '@/lib/event-manager';
import { store } from '@/lib/store';
import { initializeSingleMode } from './single-mode';

const events: kintoneAPI.js.EventType[] = ['app.record.create.show', 'app.record.edit.show'];

manager.add(events, async (event) => {
  const singleTypeConditions = store.get(singleTypePluginConditionsAtom);
  const subtableTypeConditions = store.get(subtableTypePluginConditionsAtom);

  for (const condition of singleTypeConditions) {
    initializeSingleMode({ record: event.record, condition });
  }

  for (const condition of subtableTypeConditions) {
    lookupDesktopEdition.initializeSubtableMode({ record: event.record, condition });
  }

  return event;
});
