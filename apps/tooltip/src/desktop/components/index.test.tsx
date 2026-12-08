// @vitest-environment happy-dom
import { renderShadowDesktop, type ShadowRootMount } from '@repo/design-system/shadow';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { getDefaultCommonConfig, getNewCondition, resolveTooltipDesign } from '@/lib/plugin';
import type { TooltipTrigger } from '@/schema/plugin-config';
import {
  registerWatchedFocusField,
  resetWatchedFocusFields,
  TOOLTIP_FIELD_ATTR,
} from '../focus-tracker';
import TooltipContainer from '.';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('TooltipContainer (Shadow Root)', () => {
  let container: HTMLElement;
  let mount: ShadowRootMount | null = null;

  const renderTooltip = (
    trigger: TooltipTrigger,
    options: { inline?: boolean; supportsFocusTrigger?: boolean; fieldId?: string } = {}
  ) => {
    const fieldId = options.fieldId ?? '1';
    const condition = {
      ...getNewCondition(),
      label: '<p>説明テキスト</p>',
      useCommonDesign: false,
      trigger,
    };
    let created: ShadowRootMount | null = null;
    act(() => {
      created = renderShadowDesktop(
        <TooltipContainer
          condition={condition}
          design={resolveTooltipDesign(condition, getDefaultCommonConfig())}
          fieldId={fieldId}
          supportsFocusTrigger={options.supportsFocusTrigger ?? false}
          inline={options.inline}
        />,
        {
          container,
          key: `test-tooltip-${fieldId}`,
          inlineHost: true,
        }
      );
      created.host.setAttribute(TOOLTIP_FIELD_ATTR, fieldId);
      mount = created;
    });
    if (!created) {
      throw new Error('ShadowRootMount の作成に失敗しました');
    }
    const mounted: ShadowRootMount = created;
    return {
      shadowRoot: mounted.shadowRoot,
      host: mounted.host,
      button: mounted.shadowRoot.querySelector('button'),
    };
  };

  beforeEach(() => {
    resetWatchedFocusFields();
    container = document.createElement('div');
    document.body.append(container);
    mount = null;
  });

  afterEach(() => {
    if (mount) {
      act(() => mount?.unmount());
      mount = null;
    }
    resetWatchedFocusFields();
    container.remove();
  });

  test.each(['hover', 'click'] as const)(
    'kintone 標準のラベルに置くトリガー（%s）はタブ移動の対象から外す',
    (trigger) => {
      const { button } = renderTooltip(trigger);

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
      const { button } = renderTooltip(trigger, { inline });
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
      const { button } = renderTooltip(trigger, { inline: true });

      expect(button?.getAttribute('tabindex')).toBe('-1');
      expect(button?.getAttribute('title')).toBe('');
    }
  );

  test('click トリガーはクリックで開閉し、ポップアップ内クリックを親へ伝播させず Esc キーでフェードアウトして閉じる', () => {
    vi.useFakeTimers();
    const parentClick = vi.fn();
    document.body.addEventListener('click', parentClick);
    try {
      const { shadowRoot, button } = renderTooltip('click', { inline: true });
      expect(shadowRoot.querySelector('.rb-tooltip-popup')).toBeNull();

      act(() => button?.click());
      const popup = shadowRoot.querySelector<HTMLElement>('.rb-tooltip-popup');
      expect(popup?.textContent).toContain('説明テキスト');
      expect(popup?.getAttribute('data-state')).toBe('open');
      // inline 時は祖先 th からのネイティブ title 継承を遮断する
      expect(popup?.getAttribute('title')).toBe('');

      act(() => popup?.click());
      expect(parentClick).not.toHaveBeenCalled();

      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('.rb-tooltip-popup')?.getAttribute('data-state')
      ).toBe('closing');

      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(shadowRoot.querySelector('.rb-tooltip-popup')).toBeNull();
    } finally {
      document.body.removeEventListener('click', parentClick);
      vi.useRealTimers();
    }
  });

  test('hover トリガーはホバーで開き、マウス離脱後にフェードアウトして閉じる（途中再ホバーで継続）', () => {
    vi.useFakeTimers();
    try {
      const { shadowRoot, button } = renderTooltip('hover');
      expect(shadowRoot.querySelector('[role="tooltip"]')).toBeNull();

      act(() => {
        button?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      });
      const tooltip = shadowRoot.querySelector<HTMLElement>('[role="tooltip"]');
      expect(tooltip?.textContent).toContain('説明テキスト');
      expect(tooltip?.getAttribute('data-state')).toBe('open');

      act(() => {
        button?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        vi.advanceTimersByTime(130);
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('[role="tooltip"]')?.getAttribute('data-state')
      ).toBe('closing');

      // フェードアウト途中に再びホバーすると開いた状態へ復帰する
      act(() => {
        button?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
        vi.advanceTimersByTime(150);
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('[role="tooltip"]')?.getAttribute('data-state')
      ).toBe('open');

      // 再度離脱するとフェードアウトを経て完全に閉じる
      act(() => {
        button?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        vi.advanceTimersByTime(130);
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('[role="tooltip"]')?.getAttribute('data-state')
      ).toBe('closing');

      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(shadowRoot.querySelector('[role="tooltip"]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test('focus トリガーは対象入力欄のフォーカスで開き、Shadow Host へのフォーカス移動では閉じない', () => {
    vi.useFakeTimers();
    const fieldId = '42';
    registerWatchedFocusField(fieldId);

    const fieldWrapper = document.createElement('div');
    fieldWrapper.className = `value-${fieldId}`;
    const input = document.createElement('input');
    fieldWrapper.append(input);
    document.body.append(fieldWrapper);

    try {
      const { shadowRoot, host } = renderTooltip('focus', {
        supportsFocusTrigger: true,
        fieldId,
      });

      expect(shadowRoot.querySelector('.rb-tooltip-popup')).toBeNull();

      act(() => {
        input.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      });
      expect(shadowRoot.querySelector('.rb-tooltip-popup')?.textContent).toContain('説明テキスト');

      // Shadow Root 内要素へのフォーカス移動（document 視点では host が relatedTarget になる）では閉じない
      act(() => {
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: host }));
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('.rb-tooltip-popup')?.getAttribute('data-state')
      ).toBe('open');

      // 無関係な場所へフォーカスが抜けたらフェードアウトして閉じる
      act(() => {
        input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }));
      });
      expect(
        shadowRoot.querySelector<HTMLElement>('.rb-tooltip-popup')?.getAttribute('data-state')
      ).toBe('closing');

      act(() => {
        vi.advanceTimersByTime(150);
      });
      expect(shadowRoot.querySelector('.rb-tooltip-popup')).toBeNull();
    } finally {
      fieldWrapper.remove();
      vi.useRealTimers();
    }
  });

  test('prefers-reduced-motion: reduce 時は closing を挟まず即座に閉じる', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    );

    try {
      const { shadowRoot, button } = renderTooltip('click');
      act(() => button?.click());
      expect(shadowRoot.querySelector('.rb-tooltip-popup')).not.toBeNull();

      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(shadowRoot.querySelector('.rb-tooltip-popup')).toBeNull();
    } finally {
      matchMediaSpy.mockRestore();
    }
  });
});
