import { getSpaceElement, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { ReferenceFieldView } from './reference-field-view';
import { createReferenceDataAtom } from './reference-store';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts = new Map<string, ShadowRootMount>();

const unmountAll = (): void => {
  for (const mount of activeMounts.values()) {
    try {
      mount.unmount();
    } catch {
      // アンマウント時の例外は無視
    }
  }
  activeMounts.clear();
};

const renderCondition = (condition: PluginCondition, record: kintoneAPI.RecordData): void => {
  const spaceElement = getSpaceElement(condition.spaceId);
  if (!spaceElement) {
    return;
  }

  let mount = activeMounts.get(condition.id);
  if (!mount || !spaceElement.contains(mount.host)) {
    if (mount) {
      try {
        mount.unmount();
      } catch {
        // 旧マウント破棄時の例外は無視
      }
    }
    mount = mountShadowRoot({
      container: spaceElement,
      key: `${PLUGIN_ID}-${condition.id}`,
      surface: 'desktop',
      styleSheets: getDesktopShadowStyleSheets(),
    });
    activeMounts.set(condition.id, mount);
  }

  const dataAtom = createReferenceDataAtom(condition, record);
  mount.render(<ReferenceFieldView dataAtom={dataAtom} />);
};

const { config } = restorePluginConfig();
const activeConditions = config.conditions.filter(isPluginConditionMet);

const dependentKeyFields = [...new Set(activeConditions.map((condition) => condition.keyField))];
const changeEvents = dependentKeyFields.flatMap((fieldCode) => [
  `app.record.edit.change.${fieldCode}` as kintoneAPI.js.EventType,
  `app.record.create.change.${fieldCode}` as kintoneAPI.js.EventType,
]);

manager.add(['app.record.index.show'], (event) => {
  unmountAll();
  return event;
});

manager.add(
  ['app.record.detail.show', 'app.record.edit.show', 'app.record.create.show'],
  (event) => {
    unmountAll();
    for (const condition of activeConditions) {
      renderCondition(condition, event.record);
    }
    return event;
  }
);

if (changeEvents.length > 0) {
  manager.add(changeEvents, (event) => {
    const changedFieldCode = event.type.split('.change.')[1];
    for (const condition of activeConditions) {
      if (!changedFieldCode || condition.keyField === changedFieldCode) {
        renderCondition(condition, event.record);
      }
    }
    return event;
  });
}
