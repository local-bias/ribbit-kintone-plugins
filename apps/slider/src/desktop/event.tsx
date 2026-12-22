import { getMetaFieldId_UNSTABLE, isMobile } from '@konomi-app/kintone-utilities';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { parseInitialSliderValue, resolveSliderBounds } from '@/lib/slider';
import { getDesktopShadowStyleSheets } from './shadow-styles';
import { SliderWidget } from './slider-widget';

type MountedEntry = {
  mount: ShadowRootMount;
  slotElement: HTMLDivElement;
  restoreDom: () => void;
};

const activeMounts: MountedEntry[] = [];

const unmountAll = (): void => {
  while (activeMounts.length > 0) {
    const entry = activeMounts.pop();
    try {
      entry?.mount.unmount();
      entry?.slotElement.remove();
      entry?.restoreDom();
    } catch {
      // アンマウント時の例外は無視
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
  const mobile = isMobile();

  for (const condition of activeConditions) {
    const fieldId = getMetaFieldId_UNSTABLE(condition.field);
    if (!fieldId) {
      continue;
    }

    const wrapper =
      document.querySelector<HTMLDivElement>(`.value-${fieldId} > div`) ||
      document.querySelector<HTMLDivElement>(`.value-${fieldId}`);
    if (!wrapper) {
      continue;
    }

    const cleanups: Array<() => void> = [];

    if (!mobile) {
      const fieldWrapper = document.querySelector<HTMLElement>(`.field-${fieldId}`);
      if (fieldWrapper) {
        const prevWidth = fieldWrapper.style.getPropertyValue('width');
        const prevPriority = fieldWrapper.style.getPropertyPriority('width');
        const width = fieldWrapper.clientWidth;
        if (width > 0) {
          fieldWrapper.style.setProperty('width', `${width + 250}px`, 'important');
          cleanups.push(() => {
            if (prevWidth) {
              fieldWrapper.style.setProperty('width', prevWidth, prevPriority);
            } else {
              fieldWrapper.style.removeProperty('width');
            }
          });
        }
      }
    }

    const prevDisplay = wrapper.style.display;
    const prevAlignItems = wrapper.style.alignItems;
    const prevFlexWrap = wrapper.style.flexWrap;
    wrapper.style.display = 'flex';
    wrapper.style.alignItems = 'center';
    wrapper.style.flexWrap = mobile ? 'wrap' : 'nowrap';
    cleanups.push(() => {
      wrapper.style.display = prevDisplay;
      wrapper.style.alignItems = prevAlignItems;
      wrapper.style.flexWrap = prevFlexWrap;
    });

    const nativeInput = wrapper.querySelector<HTMLInputElement>('input');
    if (nativeInput) {
      const prevMinWidth = nativeInput.style.minWidth;
      nativeInput.style.minWidth = '60px';
      cleanups.push(() => {
        nativeInput.style.minWidth = prevMinWidth;
      });
    }

    const slotElement = document.createElement('div');
    slotElement.style.display = 'inline-flex';
    slotElement.style.alignItems = 'center';
    wrapper.prepend(slotElement);

    const bounds = resolveSliderBounds(condition);
    const fieldValue = event.record[condition.field]?.value;
    const initialValue = parseInitialSliderValue(fieldValue, bounds.min, bounds.max);

    const mount = mountShadowRoot({
      container: slotElement,
      key: `${PLUGIN_ID}-${condition.id}`,
      surface: 'desktop',
      inlineHost: true,
      styleSheets: getDesktopShadowStyleSheets(),
    });
    mount.render(<SliderWidget condition={condition} initialValue={initialValue} />);
    activeMounts.push({
      mount,
      slotElement,
      restoreDom: () => {
        for (const cleanup of cleanups) {
          cleanup();
        }
      },
    });
  }

  return event;
});
