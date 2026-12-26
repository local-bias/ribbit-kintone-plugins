import { acquireScrollLock } from '@repo/design-system';

/** ボードの中で開いている、Esc で先に閉じるべき要素 */
const OPEN_OVERLAY_SELECTOR = 'dialog[open], [popover]:popover-open';

function hasOpenOverlay(element: HTMLElement): boolean {
  try {
    return element.querySelector(OPEN_OVERLAY_SELECTOR) !== null;
  } catch {
    // :popover-open に対応していない環境ではセレクター全体が無効になる
    return element.querySelector('dialog[open]') !== null;
  }
}

/** 背面のページのスクロールを止める。ページは隠れるため、スクロールバーの分の余白も残さない */
function lockPageScroll(): () => void {
  const { style } = document.documentElement;
  const previousGutter = style.scrollbarGutter;
  const release = acquireScrollLock(document);
  style.scrollbarGutter = 'auto';
  return () => {
    release();
    style.scrollbarGutter = previousGutter;
  };
}

/**
 * ボードに隠れて見えない部分を、Tab キーや読み上げで操作できないようにする。
 * ボードの祖先は対象にできないため、各階層の兄弟要素に設定する。
 */
function disableHiddenPage(element: HTMLElement): () => void {
  const root = element.getRootNode();
  const disabledElements: HTMLElement[] = [];
  let current: Element | null = root instanceof ShadowRoot ? root.host : element;
  while (current && current !== document.body) {
    for (const sibling of current.parentElement?.children ?? []) {
      if (sibling !== current && sibling instanceof HTMLElement && !sibling.inert) {
        sibling.inert = true;
        disabledElements.push(sibling);
      }
    }
    current = current.parentElement;
  }
  return () => {
    for (const disabledElement of disabledElements) {
      disabledElement.inert = false;
    }
  };
}

function showOnTopLayer(element: HTMLElement): void {
  if (typeof element.showPopover !== 'function') {
    return;
  }
  try {
    element.setAttribute('popover', 'manual');
    element.showPopover();
  } catch (error) {
    // popover 属性が残ると非表示になるため外し、CSS の固定配置だけで広げる
    element.removeAttribute('popover');
    console.warn('[kanban] Failed to show the board on the top layer:', error);
  }
}

/**
 * ボードを画面全体に広げて最前面に表示する。返り値の関数で元に戻す。
 *
 * kintone のヘッダーや祖先要素の z-index に左右されないよう Top Layer に載せる。
 * 要素を別の場所へ移さないため、スクロール位置や入力中の内容は切り替えても保たれる。
 */
export function attachMaximizedBoard(element: HTMLElement, onExit: () => void): () => void {
  let restorePage: (() => void) | null = null;

  const enter = (): void => {
    if (restorePage) {
      return;
    }
    const unlockPageScroll = lockPageScroll();
    const enableHiddenPage = disableHiddenPage(element);
    restorePage = () => {
      unlockPageScroll();
      enableHiddenPage();
    };
    showOnTopLayer(element);
  };
  const leave = (): void => {
    element.removeAttribute('popover');
    restorePage?.();
    restorePage = null;
  };
  const handleBeforePrint = (): void => {
    // ダイアログを開いたまま載せ直すと、ボードがダイアログより手前に出て操作できなくなる
    if (!element.querySelector('dialog[open]')) {
      leave();
    }
  };
  const handleKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && !event.defaultPrevented && !hasOpenOverlay(element)) {
      onExit();
    }
  };

  enter();
  document.addEventListener('keydown', handleKeyDown);
  // Top Layer の要素は1ページ目にしか印刷されないため、印刷中だけ通常の配置に戻す
  window.addEventListener('beforeprint', handleBeforePrint);
  window.addEventListener('afterprint', enter);

  return () => {
    document.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('beforeprint', handleBeforePrint);
    window.removeEventListener('afterprint', enter);
    leave();
  };
}
