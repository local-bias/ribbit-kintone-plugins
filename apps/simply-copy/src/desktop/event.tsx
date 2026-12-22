import {
  getCurrentRecord,
  getHeaderSpace,
  getSpaceElement,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import { Button } from '@repo/design-system';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { copyFieldValues } from '@/lib/copy';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];

const unmountAll = (): void => {
  while (activeMounts.length > 0) {
    const mount = activeMounts.pop();
    try {
      mount?.unmount();
    } catch {
      // アンマウント時の例外は無視して画面遷移を継続する
    }
  }
};

manager.add(['app.record.detail.show', 'app.record.index.show'], (event) => {
  unmountAll();
  return event;
});

manager.add(['app.record.create.show', 'app.record.edit.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  const activeConditions = config.conditions.filter(isPluginConditionMet);

  for (const condition of activeConditions) {
    const { id, buttonLabel, embeddingMode, spaceId, copyTargetFields } = condition;

    const targetContainer =
      embeddingMode === 'header' ? getHeaderSpace(event.type) : getSpaceElement(spaceId);
    if (!targetContainer) {
      continue;
    }

    const mount = mountShadowRoot({
      container: targetContainer,
      key: `${PLUGIN_ID}-${id}`,
      surface: 'desktop',
      inlineHost: true,
      styleSheets: getDesktopShadowStyleSheets(),
    });
    mount.host.style.margin = embeddingMode === 'header' ? '8px 8px 0 8px' : '0 8px';

    const handleClick = () => {
      const { record } = getCurrentRecord();
      const copiedCount = copyFieldValues(record, copyTargetFields);
      if (copiedCount > 0) {
        setCurrentRecord({ record });
      }
    };

    mount.render(
      <Button variant='primary' onClick={handleClick}>
        {buttonLabel || 'フィールドコピー'}
      </Button>
    );
    activeMounts.push(mount);
  }

  return event;
});
