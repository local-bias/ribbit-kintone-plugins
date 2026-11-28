import { pluginConditionsAtom } from '@/config/states/plugin';
import { manager } from '@/lib/event-manager';
import { isProd } from '@/lib/global';
import { store } from '@/lib/store';
import { currentFieldAtom, currentRecordAtom } from '../embedding-lookup-button/states/kintone';

const conditions = store.get(pluginConditionsAtom);

const dynamicConditionDstFields = conditions.flatMap((condition) =>
  condition.dynamicConditions.map((dynamicCondition) =>
    dynamicCondition.conditionType === 'insubtableField'
      ? dynamicCondition.dstAppInsubtableFieldCode
      : dynamicCondition.dstAppFieldCode
  )
);

const lookupToggleFields = conditions
  .filter((condition) => condition.isLookupToggleEnabled)
  .flatMap((condition) => condition.lookupToggleRules.map((rule) => rule.fieldCode));

const allObservedFields = [
  ...new Set([...dynamicConditionDstFields, ...lookupToggleFields]),
].filter((fieldCode) => !!fieldCode);

for (const fieldCode of allObservedFields) {
  manager.addChangeEvents(
    [
      'app.record.create.show',
      'app.record.edit.show',
      `app.record.create.change.${fieldCode}`,
      `app.record.edit.change.${fieldCode}`,
    ],
    (event) => {
      const field = event.record[fieldCode] ?? null;
      !isProd &&
        console.debug(`🐛 Dynamic condition dst field observer: ${fieldCode} changed`, field);
      store.set(currentRecordAtom, event.record);
      store.set(currentFieldAtom(fieldCode), field);
      return event;
    }
  );
}
