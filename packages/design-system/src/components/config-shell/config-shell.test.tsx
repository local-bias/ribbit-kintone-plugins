import { renderInShadow } from '@repo/shadow-dom/testing';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Alert } from '../alert';
import {
  ConfigBanner,
  ConfigConditionSidebar,
  ConfigFooter,
  ConfigShell,
  ConfigSidebar,
  ConfigSidebarCommonItem,
  ConfigSidebarItem,
} from '../config-shell';
import { PluginErrorBoundary } from '../error-boundary';
import { ProgressBar, StepIndicator } from '../progress';
import { rbToast } from '../toast';

afterEach(() => {
  rbToast.clear();
});

describe('Phase 2 テンプレート・フィードバック部品 (Shadow Root)', () => {
  it('ConfigShell + ConfigSidebar + ConfigFooter が Shadow Root 内で完結動作する', () => {
    const onSave = vi.fn();
    const onReset = vi.fn();
    const onAppend = vi.fn();
    const onSelect = vi.fn();

    const view = renderInShadow(
      <ConfigShell
        sidebar={
          <ConfigSidebar onAppend={onAppend}>
            <ConfigSidebarCommonItem active={false} onClick={() => onSelect('common')} />
            <ConfigSidebarItem active meta='設定1' label='営業案件' onClick={() => onSelect('1')} />
          </ConfigSidebar>
        }
        footer={<ConfigFooter onSave={onSave} onReset={onReset} />}
      >
        <Alert tone='info' title='お知らせ'>
          設定内容を確認してください
        </Alert>
      </ConfigShell>
    );

    // 空時でも aria-live="polite" コンテナが常時マウントされている
    expect(view.shadowRoot.querySelector('[aria-live="polite"]')).not.toBeNull();

    // サイドバー項目・保存ボタンのクリック
    const buttons = Array.from(view.shadowRoot.querySelectorAll('button'));
    const saveBtn = buttons.find((b) => b.textContent?.includes('設定を保存'));
    expect(saveBtn).toBeTruthy();

    act(() => {
      saveBtn?.click();
    });
    expect(onSave).toHaveBeenCalledTimes(1);

    // メニュートリガーを開いてリセット → 確認ダイアログ → 確定
    const triggerBtn = view.shadowRoot.querySelector(
      'button[aria-haspopup="menu"]'
    ) as HTMLButtonElement | null;
    act(() => {
      triggerBtn?.click();
    });
    const resetMenuItem = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('設定をリセット')
    );
    act(() => {
      resetMenuItem?.click();
    });
    const confirmBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('初期状態に戻す')
    );
    expect(confirmBtn).toBeTruthy();

    act(() => {
      confirmBtn?.click();
    });
    expect(onReset).toHaveBeenCalledTimes(1);

    // トースト通知が ConfigShell 内蔵の ToastViewport に描画される
    act(() => {
      rbToast.success('保存しました', { duration: 0 });
    });
    expect(view.shadowRoot.textContent).toContain('保存しました');

    view.unmount();
  });

  it('Toast は dismiss 時に closing 状態でフェードアウトし、退場中は操作不可で終了後に DOM から除去される', () => {
    vi.useFakeTimers();
    try {
      const onAction = vi.fn();
      const view = renderInShadow(
        <ConfigShell>
          <div>本文</div>
        </ConfigShell>
      );

      let toastId = 0;
      act(() => {
        toastId = rbToast.info('処理完了', {
          duration: 0,
          action: { label: '戻る', onClick: onAction },
        });
      });

      const toastEl = view.shadowRoot.querySelector<HTMLElement>('[role="status"]');
      expect(toastEl?.getAttribute('data-state')).toBe('open');
      expect(toastEl?.className).toContain('pointer-events-auto');

      const actionBtn = Array.from(view.shadowRoot.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('戻る')
      );
      act(() => {
        actionBtn?.click();
      });
      expect(onAction).toHaveBeenCalledTimes(1);

      const closingToast = view.shadowRoot.querySelector<HTMLElement>('[role="status"]');
      expect(closingToast?.getAttribute('data-state')).toBe('closing');
      expect(closingToast?.className).toContain('pointer-events-none');
      expect(
        view.shadowRoot.querySelector<HTMLElement>('.rb-toast-slot')?.getAttribute('data-state')
      ).toBe('closing');
      expect(actionBtn?.disabled).toBe(true);

      // 退場中に再クリックや再 dismiss を試みても二重実行されない
      act(() => {
        actionBtn?.click();
        rbToast.dismiss(toastId);
      });
      expect(onAction).toHaveBeenCalledTimes(1);

      act(() => {
        vi.advanceTimersByTime(180);
      });
      expect(view.shadowRoot.querySelector('[role="status"]')).toBeNull();

      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('複数トースト表示時に個別退場・上限超過の滑らかな追い出し・closing 混在時の上限判定が正しく動く', () => {
    vi.useFakeTimers();
    try {
      const view = renderInShadow(
        <ConfigShell>
          <div>本文</div>
        </ConfigShell>
      );

      const ids: number[] = [];
      act(() => {
        for (let i = 1; i <= 5; i++) {
          ids.push(rbToast.info(`通知${i}`, { duration: 0 }));
        }
      });
      expect(view.shadowRoot.querySelectorAll('[role="status"][data-state="open"]')).toHaveLength(
        5
      );
      // 下に並ぶトーストほど高い z-index を持ち、上のトーストの下方向シャドウが下のカードへ被らない
      const slots = Array.from(view.shadowRoot.querySelectorAll<HTMLElement>('.rb-toast-slot'));
      expect(Number(slots[0]?.style.zIndex)).toBeGreaterThan(Number(slots[1]?.style.zIndex));

      // 最新を閉じて closing 中（アクティブ4件）の状態で新規追加しても、最古のアクティブは追い出されない
      act(() => {
        const lastId = ids[4];
        if (lastId !== undefined) {
          rbToast.dismiss(lastId);
        }
        ids.push(rbToast.info('通知6', { duration: 0 }));
      });
      const openTexts = Array.from(
        view.shadowRoot.querySelectorAll<HTMLElement>('[role="status"][data-state="open"]')
      ).map((el) => el.textContent);
      expect(openTexts).toHaveLength(5);
      expect(openTexts[0]).toContain('通知1');
      expect(openTexts[4]).toContain('通知6');

      // さらに1件追加（アクティブ6件）すると最古のアクティブ（通知1）が closing へ遷移する
      act(() => {
        rbToast.info('通知7', { duration: 0 });
      });
      const closingEls = Array.from(
        view.shadowRoot.querySelectorAll<HTMLElement>('[role="status"][data-state="closing"]')
      );
      expect(closingEls.some((el) => el.textContent?.includes('通知1'))).toBe(true);
      expect(view.shadowRoot.querySelectorAll('[role="status"][data-state="open"]')).toHaveLength(
        5
      );
      const openSlots = Array.from(
        view.shadowRoot.querySelectorAll<HTMLElement>('.rb-toast-slot[data-state="open"]')
      );
      const closingSlots = Array.from(
        view.shadowRoot.querySelectorAll<HTMLElement>('.rb-toast-slot[data-state="closing"]')
      );
      const minOpenZ = Math.min(...openSlots.map((el) => Number(el.style.zIndex)));
      expect(closingSlots.every((el) => Number(el.style.zIndex) < minOpenZ)).toBe(true);
      expect(Number(closingSlots[0]?.style.zIndex)).toBeGreaterThan(
        Number(closingSlots[1]?.style.zIndex)
      );

      act(() => {
        vi.advanceTimersByTime(180);
      });
      expect(view.shadowRoot.querySelectorAll('[role="status"]')).toHaveLength(5);

      view.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it('Toast は prefers-reduced-motion: reduce 時に closing を挟まず即座に除去される', () => {
    const matchMediaSpy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList
    );

    try {
      const view = renderInShadow(
        <ConfigShell>
          <div>本文</div>
        </ConfigShell>
      );

      let toastId = 0;
      act(() => {
        toastId = rbToast.info('即時消去テスト', { duration: 0 });
      });
      expect(view.shadowRoot.querySelector('[role="status"]')).not.toBeNull();

      act(() => {
        rbToast.dismiss(toastId);
      });
      expect(view.shadowRoot.querySelector('[role="status"]')).toBeNull();

      view.unmount();
    } finally {
      matchMediaSpy.mockRestore();
    }
  });

  it('ProgressBar と StepIndicator が ARIA 属性付きで描画される', () => {
    const view = renderInShadow(
      <div>
        <StepIndicator
          steps={[
            { key: 'select', label: '1. 選択' },
            { key: 'confirm', label: '2. 確認' },
          ]}
          currentKey='confirm'
        />
        <ProgressBar value={68} label='全体進捗' detail='68%' />
      </div>
    );

    const progress = view.shadowRoot.querySelector('[role="progressbar"]');
    expect(progress?.getAttribute('aria-valuenow')).toBe('68');
    const currentStep = view.shadowRoot.querySelector('[aria-current="step"]');
    expect(currentStep?.textContent).toContain('2. 確認');

    view.unmount();
  });

  it('PluginErrorBoundary が例外を捕捉して再試行可能なフォールバックを描画する', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Broken = (): never => {
      throw new Error('テスト用エラー');
    };

    const view = renderInShadow(
      <PluginErrorBoundary
        config={{
          id: 'test-plugin',
          manifest: { base: { name: { ja: 'テスト', en: 'Test' }, version: '1.0.0' } },
        }}
      >
        <Broken />
      </PluginErrorBoundary>
    );

    expect(view.shadowRoot.textContent).toContain('エラーが発生しました');
    expect(view.shadowRoot.textContent).toContain('テスト用エラー');

    consoleSpy.mockRestore();
    view.unmount();
  });

  it('ConfigConditionSidebar で追加・選択・右クリックメニューのコピー/削除が動作する', () => {
    const onSelect = vi.fn();
    const onAppend = vi.fn();
    const onReorder = vi.fn();
    const onDelete = vi.fn();
    const onCopy = vi.fn();

    const items = [
      { id: 'c1', name: 'Stripe API' },
      { id: 'c2', name: 'Slack Webhook' },
    ];

    const view = renderInShadow(
      <ConfigConditionSidebar
        conditions={items}
        selectedId='c1'
        onSelect={onSelect}
        onAppend={onAppend}
        onReorder={onReorder}
        onDelete={onDelete}
        onCopy={onCopy}
        renderLabel={({ condition }) => <span>{condition.name}</span>}
      />
    );

    const buttons = Array.from(view.shadowRoot.querySelectorAll('button'));
    const addBtn = buttons.find((b) => b.textContent?.includes('新しい設定'));
    act(() => {
      addBtn?.click();
    });
    expect(onAppend).toHaveBeenCalledTimes(1);

    const secondBtn = buttons.find((b) => b.textContent?.includes('Slack Webhook'));
    act(() => {
      secondBtn?.click();
    });
    expect(onSelect).toHaveBeenCalledWith(items[1]);

    // 右クリックメニューを開いてキーボード移動（ArrowDown / Escape）とコピー・削除を実行
    const row = secondBtn?.parentElement;
    act(() => {
      row?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 })
      );
    });
    const menu = view.shadowRoot.querySelector('[role="menu"]') as HTMLElement | null;
    const menuItems = Array.from(
      view.shadowRoot.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')
    );
    expect(view.shadowRoot.activeElement).toBe(menuItems[0]);

    act(() => {
      menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    });
    expect(view.shadowRoot.activeElement).toBe(menuItems[1]);

    act(() => {
      menu?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    });
    expect(view.shadowRoot.activeElement).toBe(menuItems[0]);

    const copyItem = menuItems.find((b) => b.textContent?.includes('コピー'));
    act(() => {
      copyItem?.click();
    });
    expect(onCopy).toHaveBeenCalledWith(items[1]);

    act(() => {
      row?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 50, clientY: 50 })
      );
    });
    const deleteItem = menuItems.find((b) => b.textContent?.includes('削除'));
    act(() => {
      deleteItem?.click();
    });
    expect(onDelete).toHaveBeenCalledWith('c2');

    view.unmount();
  });

  it('ConfigConditionSidebar の extraMenuItems が対象条件に応じて描画・実行される', () => {
    const onToggle = vi.fn();
    const items = [
      { id: 'c1', name: '項目1', enabled: true },
      { id: 'c2', name: '項目2', enabled: false },
    ];

    const view = renderInShadow(
      <ConfigConditionSidebar
        conditions={items}
        selectedId='c1'
        onSelect={vi.fn()}
        onAppend={vi.fn()}
        onReorder={vi.fn()}
        onDelete={vi.fn()}
        extraMenuItems={[
          {
            id: 'toggle-enabled',
            label: (target) => (target.enabled ? '無効にする' : '有効にする'),
            onSelect: onToggle,
          },
        ]}
        renderLabel={({ condition }) => <span>{condition.name}</span>}
      />
    );

    const buttons = Array.from(view.shadowRoot.querySelectorAll('button'));
    const secondBtn = buttons.find((b) => b.textContent?.includes('項目2'));
    act(() => {
      secondBtn?.parentElement?.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 })
      );
    });

    const toggleItem = Array.from(
      view.shadowRoot.querySelectorAll<HTMLButtonElement>('button[role="menuitem"]')
    ).find((b) => b.textContent?.includes('有効にする'));
    expect(toggleItem).toBeTruthy();
    // onCopy/onPaste 未指定時は先頭の extraMenuItem へ初期フォーカスされる
    expect(view.shadowRoot.activeElement).toBe(toggleItem);

    act(() => {
      toggleItem?.click();
    });
    expect(onToggle).toHaveBeenCalledWith(items[1]);

    view.unmount();
  });

  it('ConfigShell のバナー領域が sticky かつビューポート上限高さで描画され、縦長 main に引っ張られない', () => {
    const view = renderInShadow(
      <ConfigShell banner={<ConfigBanner url='https://example.com/banner' />}>
        <div>コンテンツ</div>
      </ConfigShell>
    );

    const PADDING_CLASS_PATTERN = /\bp[xytrblse]?-/;
    const aside = view.shadowRoot.querySelector('aside');
    expect(aside).not.toBeNull();
    // 余白はバナーコンテンツ側が持つため、コンテナ側には padding を付けない（240px の描画幅を確保する）
    expect(aside?.className).not.toMatch(PADDING_CLASS_PATTERN);

    const stickyContainer = aside?.firstElementChild as HTMLElement | null;
    expect(stickyContainer).not.toBeNull();
    expect(stickyContainer?.className).toContain('sticky');
    // 具体値（kintone ヘッダー高・ビューポート追従の上限付き高さ）は tokens.css の --rb-* で定義する
    expect(stickyContainer?.className).toContain('top-(--rb-kintone-header-h)');
    expect(stickyContainer?.className).toContain('h-(--rb-config-banner-h)');
    expect(stickyContainer?.className).not.toMatch(PADDING_CLASS_PATTERN);

    const scrollWrapper = stickyContainer?.firstElementChild as HTMLElement | null;
    expect(scrollWrapper).not.toBeNull();
    expect(scrollWrapper?.className).toContain('h-full');
    expect(scrollWrapper?.className).toContain('overflow-y-auto');
    expect(scrollWrapper?.className).not.toMatch(PADDING_CLASS_PATTERN);

    const iframe = view.shadowRoot.querySelector('iframe[title="sidebar-banner"]');
    expect(iframe).not.toBeNull();
    expect(iframe?.className).toContain('block');
    expect(iframe?.className).toContain('h-full');
    expect(iframe?.className).toContain('w-full');
    expect(iframe?.className).not.toContain('min-h-[520px]');

    view.unmount();
  });

  it('ConfigFooter の saveDisabled は保存ボタンのみ無効化し、非同期 onSave 例外は runSafely で捕捉する', async () => {
    const onSaveDisabled = vi.fn();
    const disabledView = renderInShadow(
      <ConfigFooter saveDisabled onSave={onSaveDisabled} onReset={() => {}} />
    );
    const saveBtnDisabled = Array.from(disabledView.shadowRoot.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('設定を保存')
    );
    expect(saveBtnDisabled?.disabled).toBe(true);
    act(() => {
      saveBtnDisabled?.click();
    });
    expect(onSaveDisabled).not.toHaveBeenCalled();
    disabledView.unmount();

    const rejections: unknown[] = [];
    const onRejection = (event: PromiseRejectionEvent) => {
      rejections.push(event.reason);
    };
    window.addEventListener('unhandledrejection', onRejection);
    try {
      const rejectView = renderInShadow(
        <ConfigFooter
          onSave={async () => {
            throw new Error('async save failed');
          }}
        />
      );
      const saveBtn = Array.from(rejectView.shadowRoot.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('設定を保存')
      );
      await act(async () => {
        saveBtn?.click();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(rejections).toEqual([]);
      rejectView.unmount();
    } finally {
      window.removeEventListener('unhandledrejection', onRejection);
    }
  });
});
