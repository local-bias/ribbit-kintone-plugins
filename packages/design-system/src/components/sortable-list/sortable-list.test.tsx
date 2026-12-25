import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it, vi } from 'vitest';
import { SortableList } from './sortable-list';

describe('SortableList', () => {
  it('各アイテム・dragHandleLabel・gap・sortable a11y 属性を描画し、空配列も安全に扱う', () => {
    const onReorder = vi.fn();
    const view = renderInShadow(
      <SortableList
        items={[
          { id: 'a', label: '項目A' },
          { id: 'b', label: '項目B' },
        ]}
        onReorder={onReorder}
        dragHandleLabel='順序変更'
        gap='lg'
        renderItem={({ item, dragHandle }) => (
          <div>
            {dragHandle}
            <span>{item.label}</span>
          </div>
        )}
      />
    );

    expect(view.shadowRoot.textContent).toContain('項目A');
    expect(view.shadowRoot.textContent).toContain('項目B');
    const handles = view.shadowRoot.querySelectorAll('button[aria-label="順序変更"]');
    expect(handles).toHaveLength(2);
    expect(handles[0]?.getAttribute('aria-roledescription')).toBe('sortable');
    expect(view.shadowRoot.querySelector('.gap-6')).not.toBeNull();

    view.rerender(
      <SortableList
        items={[] as { id: string; label: string }[]}
        onReorder={onReorder}
        renderItem={({ item }) => <div>{item.id}</div>}
      />
    );
    expect(view.shadowRoot.querySelectorAll('button')).toHaveLength(0);
    view.unmount();
  });
});
