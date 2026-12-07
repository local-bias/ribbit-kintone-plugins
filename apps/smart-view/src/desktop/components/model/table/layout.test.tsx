// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { getNewViewField } from '@/lib/plugin';
import type { PluginViewField } from '@/schema/plugin-config';
import { MyTable } from './layout';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('MyTable 列幅と折り返しスタイル', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
  });

  const renderTable = (viewFields: PluginViewField[]) =>
    act(() => {
      root.render(
        <MyTable condition={null} viewFields={viewFields}>
          <thead>
            <tr>
              <th />
              {viewFields.map((field, i) => (
                <th key={field.id} data-custom-width={field.width > 0 ? '' : undefined}>
                  <span className='header-label'>col-{i + 1}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td data-col-index='0' />
              {viewFields.map((field, i) => (
                <td
                  key={field.id}
                  data-col-index={i + 1}
                  data-custom-width={field.width > 0 ? '' : undefined}
                >
                  value
                </td>
              ))}
            </tr>
          </tbody>
        </MyTable>
      );
    });

  const getCell = (selector: string): HTMLElement => {
    const el = container.querySelector<HTMLElement>(selector);
    if (!el) {
      throw new Error(`Element not found: ${selector}`);
    }
    return el;
  };

  test('幅指定あり・nowrap: false のセルは強制折り返しと横クリップが効く', () => {
    renderTable([{ ...getNewViewField(), fieldCode: 'url', width: 120, nowrap: false }]);

    const td = getCell("td[data-col-index='1']");
    const style = window.getComputedStyle(td);
    expect(style.minWidth).toMatch(/^0(px)?$/);
    expect(style.overflowWrap).toBe('anywhere');
    expect(style.overflowX).toBe('clip');
    expect(style.whiteSpace).not.toBe('nowrap');
    expect(style.getPropertyValue('--ribbit-svp-file-row-wrap').trim()).toBe('wrap');
  });

  test('幅指定あり・nowrap: true のセルは white-space: nowrap と overflow: auto が効く', () => {
    renderTable([{ ...getNewViewField(), fieldCode: 'code', width: 120, nowrap: true }]);

    const td = getCell("td[data-col-index='1']");
    const style = window.getComputedStyle(td);
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.overflow).toBe('auto');
    expect(style.getPropertyValue('--ribbit-svp-file-row-wrap').trim()).toBe('nowrap');
  });

  test('幅指定あり・nowrap: false・maxHeight 指定時は横 hidden・縦スクロールになる', () => {
    renderTable([
      { ...getNewViewField(), fieldCode: 'memo', width: 150, nowrap: false, maxHeight: 100 },
    ]);

    const td = getCell("td[data-col-index='1']");
    const style = window.getComputedStyle(td);
    expect(style.overflowWrap).toBe('anywhere');
    expect(style.maxHeight).toBe('100px');
    expect(style.overflowX).toBe('hidden');
    expect(style.overflowY).toBe('auto');
    expect(style.getPropertyValue('--ribbit-svp-file-row-wrap').trim()).toBe('wrap');
  });

  test('幅未指定・nowrap: true の列には overflow: auto を付与しない', () => {
    renderTable([{ ...getNewViewField(), fieldCode: 'auto', width: 0, nowrap: true }]);

    const td = getCell("td[data-col-index='1']");
    const style = window.getComputedStyle(td);
    expect(style.whiteSpace).toBe('nowrap');
    expect(style.overflowX).not.toBe('auto');
  });

  test('幅指定ありのヘッダーは1行省略スタイルが適用される', () => {
    renderTable([
      { ...getNewViewField(), fieldCode: 'fixed', width: 120, nowrap: false },
      { ...getNewViewField(), fieldCode: 'auto', width: 0, nowrap: false },
    ]);

    const fixedTh = getCell('thead th:nth-of-type(2)');
    const autoTh = getCell('thead th:nth-of-type(3)');
    const fixedLabel = getCell('thead th:nth-of-type(2) .header-label');
    const autoLabel = getCell('thead th:nth-of-type(3) .header-label');

    expect(window.getComputedStyle(fixedTh).overflow).toBe('hidden');
    expect(window.getComputedStyle(autoTh).overflow).not.toBe('hidden');
    expect(window.getComputedStyle(fixedLabel).textOverflow).toBe('ellipsis');
    expect(window.getComputedStyle(fixedLabel).overflow).toBe('hidden');
    expect(window.getComputedStyle(autoLabel).textOverflow).not.toBe('ellipsis');
  });
});
