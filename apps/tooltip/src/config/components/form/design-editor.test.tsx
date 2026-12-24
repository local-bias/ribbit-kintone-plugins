// @vitest-environment happy-dom
import { atom, createStore, Provider } from 'jotai';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { getDefaultDesign } from '@/lib/plugin';
import type { TooltipDesign } from '@/schema/plugin-config';
import { DesignEditor } from './design-editor';

vi.mock('@emoji-mart/react', () => ({
  default: ({ onEmojiSelect }: { onEmojiSelect: (emoji: { native: string }) => void }) => (
    <button
      type='button'
      data-testid='mock-emoji-picker'
      onClick={() => onEmojiSelect({ native: '🎉' })}
    >
      絵文字を選ぶ
    </button>
  ),
}));

function renderDesignEditor(initial: TooltipDesign = getDefaultDesign()) {
  const store = createStore();
  const designAtom = atom<TooltipDesign>(initial);
  const container = document.createElement('div');
  const root = createRoot(container);
  act(() => {
    root.render(
      <Provider store={store}>
        <DesignEditor designAtom={designAtom} />
      </Provider>
    );
  });
  return {
    container,
    getDesign: () => store.get(designAtom),
    unmount: () => act(() => root.unmount()),
  };
}

describe('DesignEditor', () => {
  it('表示タイプとアイコンの種類を SegmentedControl で切り替えられる', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const view = renderDesignEditor();
    try {
      const iconKindGroup = view.container.querySelector(
        '[role="radiogroup"][aria-label="アイコンの種類"]'
      );
      expect(iconKindGroup).not.toBeNull();
      const warningRadio = iconKindGroup?.querySelector<HTMLInputElement>('input[value="warning"]');
      expect(warningRadio).not.toBeNull();
      act(() => warningRadio?.click());
      expect(view.getDesign().iconType).toBe('warning');

      const displayTypeGroup = view.container.querySelector(
        '[role="radiogroup"][aria-label="表示タイプ"]'
      );
      const emojiRadio = displayTypeGroup?.querySelector<HTMLInputElement>('input[value="emoji"]');
      expect(emojiRadio).not.toBeNull();
      act(() => emojiRadio?.click());
      expect(view.getDesign().type).toBe('emoji');
      expect(
        view.container.querySelector('[role="radiogroup"][aria-label="アイコンの種類"]')
      ).toBeNull();

      const emojiPicker = view.container.querySelector<HTMLButtonElement>(
        '[data-testid="mock-emoji-picker"]'
      );
      expect(emojiPicker).not.toBeNull();
      act(() => emojiPicker?.click());
      expect(view.getDesign().emoji).toBe('🎉');
    } finally {
      view.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('最大幅プリセットの選択とカスタム値での未選択状態を正しく切り替える', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const view = renderDesignEditor({ ...getDefaultDesign(), maxWidth: 360 });
    try {
      const presetGroup = view.container.querySelector(
        '[role="radiogroup"][aria-label="最大幅プリセット"]'
      );
      expect(presetGroup).not.toBeNull();
      expect(presetGroup?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('360');

      const largeRadio = presetGroup?.querySelector<HTMLInputElement>('input[value="520"]');
      act(() => largeRadio?.click());
      expect(view.getDesign().maxWidth).toBe(520);
      expect(presetGroup?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('520');

      const incrementButton = view.container.querySelector<HTMLButtonElement>(
        'button[aria-label="最大幅を増やす"]'
      );
      expect(incrementButton).not.toBeNull();
      act(() => incrementButton?.click());
      expect(view.getDesign().maxWidth).toBe(530);
      expect(presetGroup?.querySelector('input:checked')).toBeNull();

      const smallRadio = presetGroup?.querySelector<HTMLInputElement>('input[value="240"]');
      expect(smallRadio).not.toBeNull();
      act(() => smallRadio?.click());
      expect(view.getDesign().maxWidth).toBe(240);
      expect(presetGroup?.querySelector<HTMLInputElement>('input:checked')?.value).toBe('240');
      expect(
        view.container.querySelector<HTMLInputElement>('input[role="spinbutton"]')?.value
      ).toBe('240');
    } finally {
      view.unmount();
      vi.unstubAllGlobals();
    }
  });
});
