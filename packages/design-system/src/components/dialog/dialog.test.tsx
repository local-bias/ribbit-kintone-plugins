import { renderInShadow } from '@repo/shadow-dom/testing';
import { act, StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rbToast, ToastViewport } from '../toast';
import { Dialog } from './dialog';
import { acquireScrollLock } from './scroll-lock';

afterEach(() => {
  document.documentElement.style.removeProperty('overflow');
  document.documentElement.style.removeProperty('overflow-x');
  document.documentElement.style.removeProperty('overflow-y');
  document.documentElement.style.removeProperty('scrollbar-gutter');
  document.body.style.removeProperty('overflow');
  document.body.style.removeProperty('padding-right');
  rbToast.clear();
});

describe('Dialog (Shadow Root + Top Layer <dialog>)', () => {
  it('open=true で Shadow Root 内に <dialog> を開き、タイトルと説明の ARIA が紐づく', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Dialog.Root open onClose={onClose}>
        <Dialog.Header>
          <Dialog.Title>アーカイブ作成</Dialog.Title>
          <Dialog.Description>レコードと定義を出力します</Dialog.Description>
        </Dialog.Header>
        <Dialog.Body>本文</Dialog.Body>
        <Dialog.Footer>
          <button type='button' onClick={onClose}>
            閉じる
          </button>
        </Dialog.Footer>
      </Dialog.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog');
    const title = view.shadowRoot.querySelector('h2');
    const description = view.shadowRoot.querySelector('p');
    expect(dialog).not.toBeNull();
    expect(dialog?.open || dialog?.hasAttribute('open')).toBe(true);
    expect(dialog?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(dialog?.getAttribute('aria-describedby')).toBe(description?.id);

    const closeBtn = view.shadowRoot.querySelector(
      'button[aria-label="閉じる"]'
    ) as HTMLButtonElement | null;
    act(() => {
      closeBtn?.click();
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.rerender(
      <Dialog.Root open={false} onClose={onClose}>
        <Dialog.Body>本文</Dialog.Body>
      </Dialog.Root>
    );
    expect(view.shadowRoot.querySelector('dialog')).toBeNull();

    view.unmount();
  });

  it('dismissible=false のとき cancel・閉じるボタン・強制 close イベントでも閉じない', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Dialog.Root open dismissible={false} onClose={onClose}>
        <Dialog.Header>
          <Dialog.Title>処理中</Dialog.Title>
        </Dialog.Header>
        <Dialog.Body>実行中...</Dialog.Body>
      </Dialog.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog') as HTMLDialogElement | null;
    const closeBtn = view.shadowRoot.querySelector(
      'button[aria-label="閉じる"]'
    ) as HTMLButtonElement | null;
    expect(closeBtn?.disabled).toBe(true);

    act(() => {
      dialog?.dispatchEvent(new Event('cancel', { cancelable: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    // Esc 連打等でネイティブ close が発火しても再オープンし onClose は呼ばずスクロールロックも維持する
    expect(document.documentElement.style.overflow).toBe('hidden');
    act(() => {
      dialog?.removeAttribute('open');
      dialog?.dispatchEvent(new Event('close'));
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog?.open || dialog?.hasAttribute('open')).toBe(true);
    expect(document.documentElement.style.overflow).toBe('hidden');

    view.unmount();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('内部からドラッグして枠外リリースしたクリックでは閉じず、枠外押下＋クリックでのみ閉じる', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Dialog.Root open onClose={onClose}>
        <Dialog.Body>
          <span data-testid='inner'>コピー対象テキスト</span>
        </Dialog.Body>
      </Dialog.Root>
    );

    const dialog = view.shadowRoot.querySelector('dialog') as HTMLDialogElement | null;
    const inner = view.shadowRoot.querySelector('[data-testid="inner"]') as HTMLElement | null;

    // 内部で mousedown → バックドロップ上で click（テキストドラッグ選択の枠外リリース）
    act(() => {
      inner?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      dialog?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).not.toHaveBeenCalled();

    // バックドロップ上で mousedown → click
    act(() => {
      dialog?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      dialog?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    view.unmount();
  });

  it('モーダル内のキーボードイベントが内部 React ハンドラには届き、Shadow Root 外（kintone 本体）へは伝播しない', () => {
    const outerKeydown = vi.fn();
    const innerKeydown = vi.fn();
    document.addEventListener('keydown', outerKeydown);

    const view = renderInShadow(
      <Dialog.Root open onClose={() => {}}>
        <Dialog.Body>
          <button type='button' onKeyDown={innerKeydown}>
            モーダル内ボタン
          </button>
        </Dialog.Body>
      </Dialog.Root>,
      { surface: 'desktop' }
    );

    const innerBtn = view.shadowRoot.querySelector('button');
    innerBtn?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'c', bubbles: true, composed: true })
    );
    expect(innerKeydown).toHaveBeenCalledTimes(1);
    expect(outerKeydown).not.toHaveBeenCalled();

    document.removeEventListener('keydown', outerKeydown);
    view.unmount();
  });

  it('モーダル表示中は html のみスクロールロックし、単軸 overflow や body スタイルを壊さず復元する', () => {
    document.documentElement.style.setProperty('overflow-x', 'hidden', 'important');
    document.body.style.overflow = 'auto';
    document.body.style.paddingRight = '12px';

    const view = renderInShadow(
      <Dialog.Root open onClose={() => {}}>
        <Dialog.Body>本文</Dialog.Body>
      </Dialog.Root>
    );

    expect(document.documentElement.style.overflow).toBe('hidden');
    // body には一切触らない（position: sticky 崩れと旧 MUI プラグイン競合を避けるため）
    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.style.paddingRight).toBe('12px');

    view.rerender(
      <Dialog.Root open={false} onClose={() => {}}>
        <Dialog.Body>本文</Dialog.Body>
      </Dialog.Root>
    );

    expect(document.documentElement.style.getPropertyValue('overflow-x')).toBe('hidden');
    expect(document.documentElement.style.getPropertyPriority('overflow-x')).toBe('important');
    expect(document.documentElement.style.getPropertyValue('overflow-y')).toBe('');
    expect(document.body.style.overflow).toBe('auto');
    expect(document.body.style.paddingRight).toBe('12px');

    view.unmount();
  });

  it('常設スクロールバー有無に応じて scrollbar-gutter を適切に付与・復元し、clientWidth=0 では誤発火しない', () => {
    // happy-dom 既定 (clientWidth === 0) では scrollbar-gutter を付けない
    const releaseZero = acquireScrollLock(document);
    expect(document.documentElement.style.scrollbarGutter).toBe('');
    releaseZero();

    // 常設スクロールバーがある環境 (clientWidth > 0 && innerWidth > clientWidth)
    const clientWidthSpy = vi
      .spyOn(document.documentElement, 'clientWidth', 'get')
      .mockReturnValue(window.innerWidth - 15);
    try {
      const releaseWithBar = acquireScrollLock(document);
      expect(document.documentElement.style.scrollbarGutter).toBe('stable');
      releaseWithBar();
      expect(document.documentElement.style.scrollbarGutter).toBe('');

      // 既に scrollbar-gutter: stable が指定されている場合は上書き・消去しない
      document.documentElement.style.scrollbarGutter = 'stable both-edges';
      const releaseStable = acquireScrollLock(document);
      expect(document.documentElement.style.scrollbarGutter).toBe('stable both-edges');
      releaseStable();
      expect(document.documentElement.style.scrollbarGutter).toBe('stable both-edges');
    } finally {
      clientWidthSpy.mockRestore();
    }
  });

  it('複数モーダル・StrictMode・再開閉および別バンドル同居 (@konomi-app/ui:scroll-lock@1) でも参照カウントが整合する', async () => {
    const viewA = renderInShadow(
      <StrictMode>
        <Dialog.Root open onClose={() => {}}>
          <Dialog.Body>モーダルA</Dialog.Body>
        </Dialog.Root>
      </StrictMode>
    );
    const viewB = renderInShadow(
      <Dialog.Root open onClose={() => {}}>
        <Dialog.Body>モーダルB</Dialog.Body>
      </Dialog.Root>
    );

    // 別バンドル（別モジュールインスタンス）が同時取得しても同一帳簿を共有する
    vi.resetModules();
    const freshMod = await import('./scroll-lock');
    const releaseExternal = freshMod.acquireScrollLock(document);

    expect(document.documentElement.style.overflow).toBe('hidden');

    viewA.unmount();
    expect(document.documentElement.style.overflow).toBe('hidden');

    // 再開閉しても正常にロック・解除される
    viewB.rerender(
      <Dialog.Root open={false} onClose={() => {}}>
        <Dialog.Body>モーダルB</Dialog.Body>
      </Dialog.Root>
    );
    expect(document.documentElement.style.overflow).toBe('hidden');

    viewB.rerender(
      <Dialog.Root open onClose={() => {}}>
        <Dialog.Body>モーダルB</Dialog.Body>
      </Dialog.Root>
    );
    expect(document.documentElement.style.overflow).toBe('hidden');

    viewB.unmount();
    expect(document.documentElement.style.overflow).toBe('hidden');

    // 最後の外部ロックが外れたタイミングで復元され、二重呼び出しでも壊れない
    releaseExternal();
    releaseExternal();
    expect(document.documentElement.style.overflow).toBe('');
  });

  it('dismissible=true の強制 close 発火時に親が open を閉じなくてもスクロールロックが解放される', () => {
    const onClose = vi.fn();
    const view = renderInShadow(
      <Dialog.Root open onClose={onClose}>
        <Dialog.Body>本文</Dialog.Body>
      </Dialog.Root>
    );

    expect(document.documentElement.style.overflow).toBe('hidden');

    const dialog = view.shadowRoot.querySelector('dialog') as HTMLDialogElement | null;
    act(() => {
      dialog?.removeAttribute('open');
      dialog?.dispatchEvent(new Event('close'));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(document.documentElement.style.overflow).toBe('');

    view.unmount();
  });

  it('モーダル表示中は ToastViewport が最前面の <dialog> 内へポータル描画され、ネスト開閉後も復帰する', () => {
    const onOuterClose = vi.fn();
    const onInnerClose = vi.fn();

    const view = renderInShadow(
      <>
        <ToastViewport />
        <Dialog.Root open onClose={onOuterClose} size='full'>
          <Dialog.Body>エディタ本体</Dialog.Body>
        </Dialog.Root>
      </>
    );

    const outerDialog = view.shadowRoot.querySelector('dialog') as HTMLDialogElement | null;
    expect(outerDialog).not.toBeNull();

    act(() => {
      rbToast.error('テストエラー', { duration: 0 });
    });

    // トースト領域が <dialog> の内側にポータルされ、モーダル外（inert）に取り残されない
    const liveInOuter = outerDialog?.querySelector('[aria-live="polite"]');
    expect(liveInOuter).not.toBeNull();
    expect(liveInOuter?.textContent).toContain('テストエラー');

    // トーストの閉じるボタンをクリックしても親ダイアログの backdrop close は誤発火しない
    const toastCloseBtn = liveInOuter?.querySelector(
      'button[aria-label="通知を閉じる"]'
    ) as HTMLButtonElement | null;
    expect(toastCloseBtn).not.toBeNull();
    act(() => {
      toastCloseBtn?.click();
    });
    expect(onOuterClose).not.toHaveBeenCalled();

    // 2段目のネストダイアログを開くと、最前面の2段目 <dialog> 内へ移動する
    view.rerender(
      <>
        <ToastViewport />
        <Dialog.Root open onClose={onOuterClose} size='full'>
          <Dialog.Body>エディタ本体</Dialog.Body>
        </Dialog.Root>
        <Dialog.Root open onClose={onInnerClose} size='sm'>
          <Dialog.Body>確認ダイアログ</Dialog.Body>
        </Dialog.Root>
      </>
    );

    const dialogs = view.shadowRoot.querySelectorAll('dialog');
    expect(dialogs).toHaveLength(2);
    expect(dialogs[0]?.querySelector('[aria-live="polite"]')).toBeNull();
    expect(dialogs[1]?.querySelector('[aria-live="polite"]')).not.toBeNull();

    // 全ダイアログを閉じると元の Shadow Root 直下へ戻る
    view.rerender(
      <>
        <ToastViewport />
        <Dialog.Root open={false} onClose={onOuterClose} size='full'>
          <Dialog.Body>エディタ本体</Dialog.Body>
        </Dialog.Root>
      </>
    );

    expect(view.shadowRoot.querySelector('dialog')).toBeNull();
    expect(view.shadowRoot.querySelector('[aria-live="polite"]')).not.toBeNull();

    view.unmount();
  });

  it('dismissible=false の強制 close 復帰後も ToastViewport が <dialog> 内に留まり Popover が再昇格される', () => {
    const showPopoverSpy = vi.fn();
    const hidePopoverSpy = vi.fn();
    const origShow = HTMLElement.prototype.showPopover;
    const origHide = HTMLElement.prototype.hidePopover;
    HTMLElement.prototype.showPopover = showPopoverSpy;
    HTMLElement.prototype.hidePopover = hidePopoverSpy;

    try {
      const view = renderInShadow(
        <>
          <ToastViewport />
          <Dialog.Root open dismissible={false} size='full'>
            <Dialog.Body>エディタ本体</Dialog.Body>
          </Dialog.Root>
        </>
      );

      const dialog = view.shadowRoot.querySelector('dialog') as HTMLDialogElement | null;
      expect(dialog).not.toBeNull();
      expect(dialog?.querySelector('[aria-live="polite"]')).not.toBeNull();
      expect(showPopoverSpy.mock.calls.length).toBeGreaterThanOrEqual(1);

      act(() => {
        rbToast.error('復帰テスト', { duration: 0 });
      });

      const callsBeforeNativeClose = showPopoverSpy.mock.calls.length;

      // Esc 連打等でネイティブ close が発火して再表示されても <dialog> 内ポータルを維持し再昇格する
      act(() => {
        dialog?.removeAttribute('open');
        dialog?.dispatchEvent(new Event('close'));
      });

      const liveInDialog = dialog?.querySelector('[aria-live="polite"]');
      expect(liveInDialog).not.toBeNull();
      expect(liveInDialog?.textContent).toContain('復帰テスト');
      expect(showPopoverSpy.mock.calls.length).toBeGreaterThan(callsBeforeNativeClose);

      view.unmount();
    } finally {
      HTMLElement.prototype.showPopover = origShow;
      HTMLElement.prototype.hidePopover = origHide;
    }
  });
});
