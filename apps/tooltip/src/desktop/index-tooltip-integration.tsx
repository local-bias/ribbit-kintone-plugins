import { lazyStyleSheet, renderShadowDesktop } from '@repo/design-system/shadow';
import {
  INDEX_TOOLTIP_INTEGRATION,
  type IndexTooltipApi,
  registerPluginIntegration,
} from '@repo/plugin';
import { PLUGIN_ID } from '@/lib/global';
import { resolveTooltipDesign, restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition, TooltipDesign } from '@/schema/plugin-config';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';
import TooltipContainer from './components';

const getDesktopStyleSheet = lazyStyleSheet(desktopShadowCss);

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

        // Light DOM のスロット割り当て用ラッパー（flex: none を維持）の中に独立した Shadow Root を描画する。
        const container = document.createElement('span');
        container.slot = slot.name;
        container.style.flex = 'none';
        container.style.display = 'inline-flex';
        container.style.alignItems = 'center';
        shadowRoot.host.append(container);

        const mount = renderShadowDesktop(
          <TooltipContainer {...tooltip} fieldId={fieldCode} supportsFocusTrigger={false} inline />,
          {
            container,
            key: `${PLUGIN_ID}-index-tooltip-${fieldCode}`,
            styleSheets: [getDesktopStyleSheet()],
            inlineHost: true,
          }
        );

        return () => {
          // 同期的な DOM 切断による他スロット描画時の同期 unmountDisconnected() を防ぐため、
          // まずはスロット割り当てと表示のみ外し、microtask で React ルートと要素をまとめて破棄する。
          container.slot = '';
          container.hidden = true;
          queueMicrotask(() => {
            mount.unmount();
            container.remove();
          });
        };
      },
    },
  });
}
