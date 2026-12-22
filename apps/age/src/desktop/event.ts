import { calculateAge } from '@/lib/age';
import { manager } from '@/lib/event-manager';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';

const SHOW_EVENTS = [
  'app.record.create.show',
  'app.record.edit.show',
  'app.record.index.edit.show',
] as const;

const SUBMIT_EVENTS = [
  'app.record.create.submit',
  'app.record.edit.submit',
  'app.record.index.edit.submit',
] as const;

manager.add([...SHOW_EVENTS], (event) => {
  const { config } = restorePluginConfig();
  const activeConditions = config.conditions.filter(isPluginConditionMet);

  for (const { srcFieldCode, dstFieldCode } of activeConditions) {
    const srcField = event.record[srcFieldCode];
    const dstField = event.record[dstFieldCode];
    if (!srcField || !dstField) {
      continue;
    }
    (dstField as { disabled?: boolean }).disabled = true;
  }

  return event;
});

manager.add([...SUBMIT_EVENTS], (event) => {
  const { config } = restorePluginConfig();
  const activeConditions = config.conditions.filter(isPluginConditionMet);

  for (const { srcFieldCode, dstFieldCode, isUpdateOnSave } of activeConditions) {
    const srcField = event.record[srcFieldCode];
    const dstField = event.record[dstFieldCode];
    if (!srcField || !dstField) {
      continue;
    }

    const dstValue = typeof dstField.value === 'string' ? dstField.value : '';
    if (dstValue && !isUpdateOnSave) {
      continue;
    }

    const srcValue = typeof srcField.value === 'string' ? srcField.value : '';
    if (!srcValue) {
      continue;
    }

    const age = calculateAge(srcValue);
    if (age === null || !Number.isFinite(age)) {
      continue;
    }

    dstField.value = String(age);
  }

  return event;
});
