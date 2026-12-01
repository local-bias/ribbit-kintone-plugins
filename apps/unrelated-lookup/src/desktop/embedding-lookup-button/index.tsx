import { ComponentManager } from '@repo/kintone-react';
import { lookupDesktopEdition } from '#edition-desktop';
import { manager } from '@/lib/event-manager';
import { isProd } from '@/lib/global';
import { store } from '@/lib/store';
import { singleTypePluginConditionsAtom, subtableTypePluginConditionsAtom } from '../states';
import { embeddingSingleMode } from './single-mode';

ComponentManager.getInstance().debug = !isProd;

const singleTypeConditions = store.get(singleTypePluginConditionsAtom);
const subtableTypeConditions = store.get(subtableTypePluginConditionsAtom);

for (const condition of singleTypeConditions) {
  manager.addChangeEvents(['app.record.create.show', 'app.record.edit.show'], (event) => {
    embeddingSingleMode({ condition, record: event.record });
    return event;
  });
}

for (const condition of subtableTypeConditions) {
  manager.addChangeEvents(
    [
      'app.record.create.show',
      'app.record.edit.show',
      `app.record.create.change.${condition.dstSubtableFieldCode}`,
      `app.record.edit.change.${condition.dstSubtableFieldCode}`,
      `app.record.index.edit.change.${condition.dstSubtableFieldCode}`,
    ],
    (event) => {
      lookupDesktopEdition.embeddingSubtableMode({ condition, record: event.record });
      return event;
    }
  );
}
