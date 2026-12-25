import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { getQueryBuilderI18n } from './i18n';
import { QueryBuilder } from './query-builder';

const fields = [
  { code: 'title', label: '件名', type: 'SINGLE_LINE_TEXT' },
  { code: 'status', label: 'ステータス', type: 'DROP_DOWN' },
];

describe('QueryBuilder / getQueryBuilderI18n', () => {
  it('locale を正規化しフォールバックする', () => {
    expect(getQueryBuilderI18n('ja').locale).toBe('ja');
    expect(getQueryBuilderI18n('en').locale).toBe('en');
    expect(getQueryBuilderI18n('zh_TW').locale).toBe('zh-tw');
    expect(getQueryBuilderI18n('unknown').locale).toBe('ja');
    expect(getQueryBuilderI18n('ja').t('addCondition')).toBe('条件を追加');
  });

  it('loading / error / 空状態 / 条件追加 / パース不能クエリの raw フォールバックを検証する', () => {
    const onChange = vi.fn();
    const view = renderInShadow(
      <QueryBuilder value='' onChange={onChange} fields={fields} loading />
    );
    expect(view.shadowRoot.querySelector('[aria-hidden="true"]')).not.toBeNull();

    view.rerender(<QueryBuilder value='' onChange={onChange} fields={fields} error='取得失敗' />);
    expect(view.shadowRoot.textContent).toContain('取得失敗');

    view.rerender(<QueryBuilder value='' onChange={onChange} fields={fields} />);
    const addBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(getQueryBuilderI18n('ja').t('addCondition'))
    );
    expect(addBtn).not.toBeNull();
    act(() => {
      addBtn?.click();
    });
    expect(view.shadowRoot.querySelector('select')).not.toBeNull();

    view.rerender(<QueryBuilder value='(((broken query' onChange={onChange} fields={fields} />);
    expect(view.shadowRoot.querySelector('textarea')).not.toBeNull();
    expect(view.shadowRoot.querySelector('[role="status"]')).not.toBeNull();
    view.unmount();
  });
});
