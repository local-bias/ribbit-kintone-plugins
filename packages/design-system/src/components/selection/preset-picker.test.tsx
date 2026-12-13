import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { PresetPicker } from './index';

it('個別調整中は未選択で、選択時は見本の元データを渡し、別グループや無効な候補と干渉しない', () => {
  const onSelect = vi.fn();
  const options = [
    { id: 'a', label: '標準', sample: 'Aa' },
    { id: 'b', label: '太字', sample: 'Bb', disabled: true },
  ];
  const group = (selectedId: string | null, disabled = false) => (
    <PresetPicker
      aria-label='書式'
      options={options}
      selectedId={selectedId}
      onSelect={onSelect}
      renderPreview={(item) => item.sample}
      disabled={disabled}
    />
  );
  const view = renderInShadow(
    <>
      {group(null)}
      {group('a', true)}
    </>
  );
  const [first, second, other] = view.shadowRoot.querySelectorAll('input');
  if (!first || !second || !other) throw new Error('候補が不足しています');
  expect(first.checked || second.checked).toBe(false);
  expect(first.name).toBe(second.name);
  expect(other.name).not.toBe(first.name);
  expect(other.checked).toBe(true);
  expect(second.disabled && other.disabled).toBe(true);
  expect(view.shadowRoot.querySelector('[aria-hidden=true]')?.textContent).toBe('Aa');
  act(() => {
    second.click();
    other.click();
    first.click();
  });
  expect(onSelect).toHaveBeenCalledExactlyOnceWith(options[0]);
  view.rerender(group('a'));
  expect(view.shadowRoot.querySelector('input')?.checked).toBe(true);
  view.unmount();
});
