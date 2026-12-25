import { store } from '@repo/jotai';
import { setFieldDisabled } from '@repo/utils';
import { manager } from '@/lib/event-manager';
import { validPluginConditionsAtom } from '../public-state';

manager.add(
  ['app.record.create.show', 'app.record.edit.show', 'app.record.index.edit.show'],
  (event) => {
    const conditions = store
      .get(validPluginConditionsAtom)
      .filter((condition) => condition.isFieldDisabled);

    for (const condition of conditions) {
      const field = event.record[condition.fieldCode];
      if (!field) {
        continue;
      }
      setFieldDisabled(field, true);
    }

    return event;
  }
);
