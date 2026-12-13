import { renderInShadow } from '@repo/shadow-dom/testing';
import { describe, expect, it } from 'vitest';
import { Button } from '../button';
import { EmptyState } from './empty-state';

describe('EmptyState', () => {
  it('タイトル・説明・アクションを描画する', () => {
    const view = renderInShadow(
      <EmptyState
        title='表示するレコードがありません'
        description='検索条件を変更するか、新しいカードを追加してください。'
        action={<Button variant='outline'>フィルタをクリア</Button>}
      />
    );

    expect(view.rootElement.textContent).toContain('表示するレコードがありません');
    expect(view.rootElement.textContent).toContain(
      '検索条件を変更するか、新しいカードを追加してください。'
    );
    expect(view.shadowRoot.querySelector('button')?.textContent).toBe('フィルタをクリア');
    view.unmount();
  });
});
