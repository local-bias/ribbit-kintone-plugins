// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getDefaultCommonConfig, getNewCondition, resolveTooltipDesign } from '@/lib/plugin';
import type { TooltipTrigger } from '@/schema/plugin-config';
import TooltipContainer from '.';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('TooltipContainer', () => {
  let container: HTMLElement;
  let root: Root;

  const render = (trigger: TooltipTrigger, inline?: boolean) => {
    const condition = { ...getNewCondition(), label: '説明', useCommonDesign: false, trigger };
    act(() => {
      root.render(
        <TooltipContainer
          condition={condition}
          design={resolveTooltipDesign(condition, getDefaultCommonConfig())}
          fieldId='1'
          supportsFocusTrigger={false}
          inline={inline}
        />
      );
    });
    return container.querySelector('button');
  };

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  test.each(['hover', 'click'] as const)(
    'kintone 標準のラベルに置くトリガー（%s）はタブ移動の対象から外す',
    (trigger) => {
      const button = render(trigger);

      expect(button?.getAttribute('tabindex')).toBe('-1');
      expect(button?.hasAttribute('title')).toBe(false);
    }
  );

  test.each([
    ['hover', false],
    ['hover', true],
    ['click', false],
    ['click', true],
  ] as const)('トリガー（%s / inline: %s）のクリックは親要素へ伝播させない', (trigger, inline) => {
    const parentClick = vi.fn();
    document.body.addEventListener('click', parentClick);
    try {
      const button = render(trigger, inline);
      act(() => button?.click());

      expect(button).not.toBeNull();
      expect(parentClick).not.toHaveBeenCalled();
    } finally {
      document.body.removeEventListener('click', parentClick);
    }
  });

  test.each(['hover', 'click'] as const)(
    '一覧見出しに埋め込むトリガー（%s）もタブ移動の対象外にする',
    (trigger) => {
      const button = render(trigger, true);

      expect(button?.getAttribute('tabindex')).toBe('-1');
      expect(button?.getAttribute('title')).toBe('');
    }
  );
});
