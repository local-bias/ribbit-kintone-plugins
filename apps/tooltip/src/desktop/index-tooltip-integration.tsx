import {
  INDEX_TOOLTIP_INTEGRATION,
  type IndexTooltipApi,
  registerPluginIntegration,
} from '@repo/plugin';
import { createRoot } from 'react-dom/client';
import { resolveTooltipDesign, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition, TooltipDesign } from '@/schema/plugin-config';
import TooltipContainer from './components';

function loadIndexTooltips() {
  const { conditions, common } = restorePluginConfig();
  const tooltips = new Map<string, { condition: PluginCondition; design: TooltipDesign }>();

  for (const condition of conditions) {
    const { fieldCode, enabled, targetEvents } = condition;
    if (fieldCode && enabled && targetEvents.includes('index') && !tooltips.has(fieldCode)) {
      tooltips.set(fieldCode, {
        condition,
        design: resolveTooltipDesign(condition, common),
      });
    }
  }

  return tooltips;
}

export function registerIndexTooltipIntegration() {
  let tooltips: ReturnType<typeof loadIndexTooltips> | undefined;

  return registerPluginIntegration<IndexTooltipApi>({
    ...INDEX_TOOLTIP_INTEGRATION,
    api: {
      version: INDEX_TOOLTIP_INTEGRATION.version,
      mountIndexTooltip(fieldCode, slot) {
        const shadowRoot = slot.getRootNode();
        if (!(shadowRoot instanceof ShadowRoot) || !slot.name) {
          return;
        }

        tooltips ??= loadIndexTooltips();
        const tooltip = tooltips.get(fieldCode);
        if (!tooltip) {
          return;
        }

        // スロットで見出し内に表示しつつ、ツールチップの CSS とポータルはページ側で共有する。
        const container = document.createElement('span');
        container.slot = slot.name;
        container.style.flex = 'none';
        shadowRoot.host.append(container);

        const root = createRoot(container);
        root.render(
          <TooltipContainer {...tooltip} fieldId={fieldCode} supportsFocusTrigger={false} inline />
        );

        return () => {
          container.remove();
          // 呼び出し元の React が見出しを破棄し終えてから、別の React ルートを破棄する。
          queueMicrotask(() => root.unmount());
        };
      },
    },
  });
}
