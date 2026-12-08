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

  it('ConfigShell のバナー領域が sticky かつビューポート上限高さで描画され、縦長 main に引っ張られない', () => {
    const view = renderInShadow(
      <ConfigShell banner={<ConfigBanner url='https://example.com/banner' />}>
        <div>コンテンツ</div>
      </ConfigShell>
    );

    const aside = view.shadowRoot.querySelector('aside');
    expect(aside).not.toBeNull();

    const stickyContainer = aside?.firstElementChild as HTMLElement | null;
    expect(stickyContainer).not.toBeNull();
    expect(stickyContainer?.className).toContain('sticky');
    // 具体値（kintone ヘッダー高・ビューポート追従の上限付き高さ）は tokens.css の --rb-* で定義する
    expect(stickyContainer?.className).toContain('top-(--rb-kintone-header-h)');
    expect(stickyContainer?.className).toContain('h-(--rb-config-banner-h)');

    const scrollWrapper = stickyContainer?.firstElementChild as HTMLElement | null;
    expect(scrollWrapper).not.toBeNull();
    expect(scrollWrapper?.className).toContain('h-full');
    expect(scrollWrapper?.className).toContain('overflow-y-auto');

    const iframe = view.shadowRoot.querySelector('iframe[title="sidebar-banner"]');
    expect(iframe).not.toBeNull();
    expect(iframe?.className).toContain('block');
    expect(iframe?.className).toContain('h-full');
    expect(iframe?.className).toContain('w-full');
    expect(iframe?.className).not.toContain('min-h-[520px]');

    view.unmount();
  });
});
