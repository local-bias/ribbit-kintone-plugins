import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDesignSystemNotifier,
  MOTION_EXIT_DURATION_MS,
  rbToast,
  ToastViewport,
} from './toast';

describe('rbToast / ToastViewport / createDesignSystemNotifier', () => {
  afterEach(() => {
    rbToast.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('4 トーン描画・role 切替・description・手動クローズ・placement を検証する', () => {
    const view = renderInShadow(<ToastViewport placement='bottom-left' closeLabel='閉じる' />);
    const viewport = view.shadowRoot.querySelector('[data-placement="bottom-left"]');
    expect(viewport?.className).toContain('left-6');

    act(() => {
      rbToast.info('情報', { description: '詳細', duration: 0 });
      rbToast.warning('注意', { duration: 0 });
      rbToast.error('失敗', { duration: 0 });
    });
    expect(view.shadowRoot.querySelectorAll('[role="status"]')).toHaveLength(2);
    expect(view.shadowRoot.querySelectorAll('[role="alert"]')).toHaveLength(1);
    expect(view.shadowRoot.textContent).toContain('詳細');
    expect(view.shadowRoot.textContent).toContain('注意');

    const closeBtn = view.shadowRoot.querySelector(
      'button[aria-label="閉じる"]'
    ) as HTMLButtonElement;
    vi.useFakeTimers();
    act(() => {
      closeBtn.click();
    });
    act(() => {
      vi.advanceTimersByTime(MOTION_EXIT_DURATION_MS + 50);
    });
    expect(view.shadowRoot.querySelectorAll('[role="status"]')).toHaveLength(1);
    view.unmount();
  });

  it('既定 4000ms で自動消去し、10 件超の連打時は 10 件上限を維持する', () => {
    vi.useFakeTimers();
    const view = renderInShadow(<ToastViewport />);

    act(() => {
      rbToast.success('自動消去');
    });
    expect(view.shadowRoot.textContent).toContain('自動消去');
    act(() => {
      vi.advanceTimersByTime(4000 + MOTION_EXIT_DURATION_MS + 50);
    });
    expect(view.shadowRoot.textContent).not.toContain('自動消去');

    act(() => {
      for (let i = 0; i < 15; i += 1) {
        rbToast.info(`msg-${i}`, { duration: 0 });
      }
    });
    expect(view.shadowRoot.querySelectorAll('[role="status"]')).toHaveLength(10);
    view.unmount();
  });

  it('createDesignSystemNotifier が保存完了時の戻るアクションを実行する', () => {
    const backSpy = vi.spyOn(history, 'back').mockImplementation(() => {});
    const view = renderInShadow(<ToastViewport />);
    const notifier = createDesignSystemNotifier({
      saveDescription: '反映案内',
      returnLabel: '一覧へ戻る',
      saveWithReturnAction: true,
    });

    act(() => {
      notifier.success('保存しました', { isSave: true });
    });
    expect(view.shadowRoot.textContent).toContain('反映案内');
    const actionBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find(
      (b) => b.textContent === '一覧へ戻る'
    );
    act(() => {
      actionBtn?.click();
    });
    expect(backSpy).toHaveBeenCalledTimes(1);
    view.unmount();
  });
});
