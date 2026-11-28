import { lookupDesktopEdition } from '#edition-desktop';
import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { manager } from '@/lib/event-manager';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { isLookupToggleActiveAtom } from '../lookup-toggle';
import { singleTypePluginConditionsAtom, subtableTypePluginConditionsAtom } from '../states';
import { singleModeOnSave } from './single-mode';

const events: kintoneAPI.js.EventType[] = ['app.record.create.submit', 'app.record.edit.submit'];

manager.add(events, async (event) => {
  const filter = (c: PluginCondition) =>
    c.saveAndLookup && store.get(isLookupToggleActiveAtom(c.id));
  const singleTypeConditions = store.get(singleTypePluginConditionsAtom).filter(filter);
  const subtableTypeConditions = store.get(subtableTypePluginConditionsAtom).filter(filter);

  for (const condition of singleTypeConditions) {
    await singleModeOnSave({ event, condition });
  }

  for (const condition of subtableTypeConditions) {
    await lookupDesktopEdition.subtableModeOnSave({ event, condition });
  }

  return event;
});
