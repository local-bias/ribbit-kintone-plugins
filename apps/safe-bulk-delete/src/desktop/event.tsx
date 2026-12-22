import { getHeaderSpace } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isConditionShownInView, isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { BulkDeleteButton } from './components/bulk-delete-button';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];

const unmountAll = (): void => {
  while (activeMounts.length > 0) {
    const mount = activeMounts.pop();
    try {
      mount?.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
};

manager.add(['app.record.index.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  const conditions = config.conditions.filter(
    (condition) =>
      isPluginConditionMet(condition) && isConditionShownInView(condition, event.viewId)
  );
  if (conditions.length === 0) {
    return event;
  }

  const headerSpace = getHeaderSpace(event.type);
  if (!headerSpace) {
    return event;
  }

  for (const condition of conditions) {
    const mount = mountShadowRoot({
      container: headerSpace,
      key: `${PLUGIN_ID}-bulk-delete-${condition.id}`,
      surface: 'desktop',
      inlineHost: true,
      styleSheets: getDesktopShadowStyleSheets(),
    });
    mount.host.style.marginLeft = '8px';
    mount.render(<BulkDeleteButton condition={condition} />);
    activeMounts.push(mount);
  }

  return event;
});
