// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedTocHeading } from './target-resolver';
import { startVisibilityObserver, stopVisibilityObserver } from './visibility-observer';

const flushAsync = () =>
  new Promise<void>((resolve) => {
    setTimeout(() => resolve(), 30);
  });

describe('visibility-observer', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <div id="record-gaia">
        <div id="ribbit-toc-plugin-root"><div id="toc-child"></div></div>
        <div id="sec-1">セクション1</div>
        <div id="sec-2">セクション2</div>
      </div>
    `;
  });

  afterEach(() => {
    stopVisibilityObserver();
  });

  it('DOMのstyle変更による非表示・再表示を検知してコールバックへ通知する', async () => {
    const sec1 = document.getElementById('sec-1') as HTMLElement;
    const sec2 = document.getElementById('sec-2') as HTMLElement;
    const headings: ResolvedTocHeading[] = [
      {
        id: 'h1',
        targetType: 'space',
        targetKey: 'sec-1',
        label: 'セクション1',
        color: '#aaa',
        renderHeading: false,
        level: 0,
        element: sec1,
        parentGroupElement: null,
      },
      {
        id: 'h2',
        targetType: 'space',
        targetKey: 'sec-2',
        label: 'セクション2',
        color: '#aaa',
        renderHeading: false,
        level: 0,
        element: sec2,
        parentGroupElement: null,
      },
    ];

    const updates: string[][] = [];
    startVisibilityObserver(headings, true, (visibleIds) => {
      updates.push([...visibleIds].sort());
    });

    // 初回評価
    expect(updates).toEqual([['h1', 'h2']]);

    // TOC自身のDOM変化は無視される
    const tocChild = document.getElementById('toc-child') as HTMLElement;
    tocChild.className = 'active';
    await flushAsync();
    expect(updates).toHaveLength(1);

    // sec-2 を非表示に変更
    sec2.style.display = 'none';
    await flushAsync();
    expect(updates).toEqual([['h1', 'h2'], ['h1']]);

    // sec-2 を再表示に変更
    sec2.style.display = '';
    await flushAsync();
    expect(updates).toEqual([['h1', 'h2'], ['h1'], ['h1', 'h2']]);
  });

  it('enabled=false のときは非表示要素も含めて全件表示扱いとする', () => {
    const sec1 = document.getElementById('sec-1') as HTMLElement;
    sec1.style.display = 'none';

    const onChange = vi.fn();
    startVisibilityObserver(
      [
        {
          id: 'h1',
          targetType: 'space',
          targetKey: 'sec-1',
          label: 'セクション1',
          color: '#aaa',
          renderHeading: false,
          level: 0,
          element: sec1,
          parentGroupElement: null,
        },
      ],
      false,
      onChange
    );

    expect(onChange).toHaveBeenCalledTimes(1);
    const firstArg = onChange.mock.calls[0]?.[0] as Set<string> | undefined;
    expect([...(firstArg ?? [])]).toEqual(['h1']);
  });
});
