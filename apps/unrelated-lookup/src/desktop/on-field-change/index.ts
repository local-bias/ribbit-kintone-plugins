import { lookupDesktopEdition } from '#edition-desktop';
import { manager } from '@/lib/event-manager';
import { store } from '@/lib/store';
import { singleTypePluginConditionsAtom, subtableTypePluginConditionsAtom } from '../states';
import { onFieldChange } from './single-mode';

const singleTypeConditions = store.get(singleTypePluginConditionsAtom);
const subtableTypeConditions = store.get(subtableTypePluginConditionsAtom);

for (const condition of singleTypeConditions) {
  manager.addChangeEvents(
    [
      `app.record.create.change.${condition.dstField}`,
      `app.record.edit.change.${condition.dstField}`,
    ],
    (event) => {
      onFieldChange({ condition, record: event.record });
      return event;
    }
  );
}

for (const condition of subtableTypeConditions) {
  manager.addChangeEvents(
    [
      `app.record.create.change.${condition.dstInsubtableFieldCode}`,
      `app.record.edit.change.${condition.dstInsubtableFieldCode}`,
    ],
    (event) => {
      lookupDesktopEdition.onInsubtableFieldChange({ condition, record: event.record });
      return event;
    }
  );
}
