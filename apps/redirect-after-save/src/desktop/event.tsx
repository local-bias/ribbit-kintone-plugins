import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { mountShadowRoot } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { getTransitionUrl, isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { RedirectDialog } from './redirect-dialog';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const { config } = restorePluginConfig();

for (const condition of config.conditions) {
  if (!isPluginConditionMet(condition)) {
    continue;
  }

  const events: kintoneAPI.js.EventType[] = [];
  if (condition.trigger.includes('create')) {
    events.push('app.record.create.submit.success');
  }
  if (condition.trigger.includes('edit')) {
    events.push('app.record.edit.submit.success');
  }

  if (events.length === 0) {
    continue;
  }

  manager.add(events, async (event) => {
    if (condition.isDialogHidden) {
      const url = getTransitionUrl(condition.transitions[0]);
      if (url) {
        event.url = url;
      }
      return event;
    }

    const mount = mountShadowRoot({
      container: document.body,
      key: `${PLUGIN_ID}-dialog-${condition.id}`,
      surface: 'desktop',
      styleSheets: getDesktopShadowStyleSheets(),
    });

    try {
      const result = await new Promise<string | null>((resolve) => {
        mount.render(<RedirectDialog condition={condition} onResolve={resolve} />);
      });

      if (result) {
        event.url = result;
      }
    } finally {
      try {
        mount.unmount();
      } catch {
        // アンマウント時の例外は遷移を阻害しないよう無視
      }
    }

    return event;
  });
}
