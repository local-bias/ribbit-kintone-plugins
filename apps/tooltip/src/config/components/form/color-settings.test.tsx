// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { getDefaultDesign } from '@/lib/plugin';
import { ColorSettings } from './color-settings';

it('配色の選択は3色だけをまとめて変更し、色の入れ替えは透明度と表記を維持する', () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const container = document.createElement('div');
  const root = createRoot(container);
  const onChange = vi.fn();
  const design = getDefaultDesign();
  try {
    act(() => root.render(<ColorSettings design={design} onChange={onChange} />));
    const preset = container.querySelector<HTMLInputElement>('input[value="info"]');
    if (!preset) throw new Error('情報プリセットがありません');
    act(() => preset.click());
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      backgroundColor: '#1e40af',
      foregroundColor: '#eff6ff',
      iconColor: '#2563eb',
    });

    const custom = { ...design, backgroundColor: '#BcD8', foregroundColor: '#FFF' };
    act(() => root.render(<ColorSettings design={custom} onChange={onChange} />));
    expect(container.querySelector('input:checked')).toBeNull();
    act(() => container.querySelector('button')?.click());
    expect(onChange).toHaveBeenLastCalledWith({
      backgroundColor: '#FFF',
      foregroundColor: '#BcD8',
    });

    act(() =>
      root.render(
        <ColorSettings
          design={{ ...design, type: 'emoji', backgroundColor: '#x' }}
          onChange={onChange}
        />
      )
    );
    expect(container.querySelectorAll('input[type="color"]')).toHaveLength(2);
    expect(container.querySelector('button')?.disabled).toBe(true);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
