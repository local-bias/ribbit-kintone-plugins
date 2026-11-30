// ─── Focus trap helpers ────────────────────────────────────────
// Keeps keyboard Tab navigation cycling within a container while a modal
// dialog is open, instead of escaping into the rest of the page.

const FOCUSABLE_SELECTOR =
  'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const FORM_CONTROL_TAGS = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA']);

/**
 * HTML 仕様に従い、フォームコントロールが祖先方向のいずれかの `<fieldset disabled>` で
 * 無効化されているかを判定する (`<a href>` 等の非フォームコントロールは対象外、
 * 各 `<fieldset disabled>` 直下の最初の `<legend>` 内はその fieldset では無効化されない)。
 */
function isDisabledInFieldset(el: HTMLElement): boolean {
  if (!FORM_CONTROL_TAGS.has(el.tagName)) return false;
  let current: Element | null = el.parentElement;
  while (current) {
    if (current.tagName === 'FIELDSET' && current.hasAttribute('disabled')) {
      const firstLegend = Array.from(current.children).find((c) => c.tagName === 'LEGEND');
      if (!firstLegend || !firstLegend.contains(el)) return true;
    }
    current = current.parentElement;
  }
  return false;
}

function hasHiddenDisplayAncestor(el: HTMLElement): boolean {
  let current: HTMLElement | null = el;
  while (current) {
    if (getComputedStyle(current).display === 'none') return true;
    current = current.parentElement;
  }
  return false;
}

function isVisibleFocusable(el: HTMLElement): boolean {
  if (isDisabledInFieldset(el)) return false;
  if (el.offsetParent !== null) return true;
  // position: fixed な要素は可視でも offsetParent が null になる。
  // ただし祖先が display: none の場合や自身が不可視 (visibility: hidden/collapse) の場合は除外する。
  const style = getComputedStyle(el);
  if (style.position !== 'fixed') return false;
  if (style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  return !hasHiddenDisplayAncestor(el);
}

/**
 * Shadow DOM を貫いた、実際にフォーカスを持っている要素。
 *
 * `document.activeElement` は最も外側の shadow host で止まる。Web Component の中の
 * ボタンから開いたダイアログが、閉じるときに host (= フォーカスできない要素) へ
 * 戻そうとして戻し損ねるので、戻り先の記録にはこちらを使う。
 * closed な shadow root は外から覗けないため、そこで止まる。
 */
export function getDeepActiveElement(doc: Document = document): HTMLElement | null {
  let el = doc.activeElement;
  while (el?.shadowRoot?.activeElement) {
    el = el.shadowRoot.activeElement;
  }
  return el as HTMLElement | null;
}

export function getFocusableElements(container: ParentNode): HTMLElement[] {
  const nodes = container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
  return Array.from(nodes).filter(isVisibleFocusable);
}

/**
 * Wraps Tab/Shift+Tab within `container`'s focusable elements. Call from a
 * `keydown` handler scoped to (or bubbling up through) the container.
 */
export function trapTabFocus(
  e: KeyboardEvent,
  container: ParentNode,
  activeElement: Element | null,
  onEmptyFallback: () => void
): void {
  const focusable = getFocusableElements(container);

  if (focusable.length === 0) {
    e.preventDefault();
    onEmptyFallback();
    return;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (!first || !last) return;
  const activeIndex = activeElement ? focusable.indexOf(activeElement as HTMLElement) : -1;

  if (e.shiftKey) {
    if (activeIndex <= 0) {
      e.preventDefault();
      last.focus();
    }
  } else if (activeIndex === -1 || activeIndex === focusable.length - 1) {
    e.preventDefault();
    first.focus();
  }
}
