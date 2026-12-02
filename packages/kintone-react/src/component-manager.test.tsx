import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ComponentManager } from './component-manager';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ComponentManager', () => {
  const manager = ComponentManager.getInstance();
  const mountedIds: string[] = [];

  afterEach(() => {
    for (const id of mountedIds.splice(0)) {
      act(() => {
        manager.destroyComponent(id);
      });
    }
    document.body.replaceChildren();
  });

  it('シングルトンインスタンスを返す', () => {
    expect(ComponentManager.getInstance()).toBe(manager);
  });

  it('renderComponent でマウント・更新・親要素差し替え・destroyComponent による削除ができる', () => {
    const parent1 = document.createElement('div');
    const parent2 = document.createElement('div');
    const existingChild = document.createElement('span');
    existingChild.textContent = 'existing';
    parent1.append(existingChild);
    document.body.append(parent1, parent2);

    const onReady = vi.fn();
    mountedIds.push('widget-1');

    // 初回マウント (prepend: true)
    act(() => {
      manager.renderComponent({
        id: 'widget-1',
        component: <p>first</p>,
        parentElement: parent1,
        prepend: true,
        onRootElementReady: onReady,
      });
    });

    expect(manager.hasComponent('widget-1')).toBe(true);
    expect(onReady).toHaveBeenCalledTimes(1);
    expect(parent1.firstElementChild?.getAttribute('data-cm-id')).toBe('widget-1');
    expect(parent1.textContent).toContain('first');

    // 同一 ID で別親要素へ再レンダリングすると DOM 要素が移動して中身が更新される
    act(() => {
      manager.renderComponent({
        id: 'widget-1',
        component: <p>second</p>,
        parentElement: parent2,
      });
    });

    expect(parent1.querySelector('[data-cm-id="widget-1"]')).toBeNull();
    expect(parent2.querySelector('[data-cm-id="widget-1"]')?.textContent).toBe('second');

    // destroyComponent で DOM 削除＆キャッシュ除去
    act(() => {
      manager.destroyComponent('widget-1');
    });

    expect(manager.hasComponent('widget-1')).toBe(false);
    expect(parent2.querySelector('[data-cm-id="widget-1"]')).toBeNull();
  });
});
