const MENU_SELECTOR = '[role="menu"]';
const MENU_ITEM_SELECTOR = '[role="menuitem"]';

/**
 * パネルの中の、選べる（無効でない）項目を表示順に返す。
 * サブメニューは別のパネルなので含めない。
 */
export function getMenuItems(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR)).filter(
    (item) => item.closest(MENU_SELECTOR) === panel && !item.hasAttribute('data-disabled')
  );
}

/**
 * node と同じツリー（Document か ShadowRoot）で、フォーカスされている要素を返す。
 *
 * document.activeElement は使わない。Shadow Root の中にフォーカスがあると、
 * document.activeElement はホスト要素を指したまま変わらないため（Radix のメニューが矢印キーで壊れる原因）。
 */
export function getActiveElementIn(node: Node): Element | null {
  // instanceof Document / ShadowRoot は realm（iframe など）が違うと false になるため、プロパティの有無で判定する
  const root: Node & Partial<Pick<DocumentOrShadowRoot, 'activeElement'>> = node.getRootNode();
  return root.activeElement ?? null;
}

/** Shadow Root の中まで降りて、実際にフォーカスされている要素を返す */
export function getDeepActiveElement(doc: Document): HTMLElement | null {
  let active = doc.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active instanceof HTMLElement ? active : null;
}

/** 最上位レイヤーに表示する。Popover API のないブラウザでは何もしない（position: fixed で表示される） */
export function showPopover(element: HTMLElement): void {
  if (typeof element.showPopover !== 'function') {
    return;
  }
  try {
    element.showPopover();
  } catch (error) {
    // すでに開いている場合は InvalidStateError になる。表示はされているので、それ以外だけを伝える
    if (!(error instanceof DOMException && error.name === 'InvalidStateError')) {
      throw error;
    }
  }
}
