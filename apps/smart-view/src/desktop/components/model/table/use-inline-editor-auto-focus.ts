import { useEffect } from 'react';

const FOCUSABLE_SELECTOR = [
  'input:not([type="hidden"]):not([disabled])',
  'textarea:not([disabled])',
  '[role="combobox"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

/**
 * 末尾にキャレットを置ける入力欄の type
 *
 * 仕様上 setSelectionRange を使えるのはこれらのみで、email・number・date 等では例外になる
 */
const CARET_INPUT_TYPES = ['text', 'url', 'tel', 'search', 'password'];

/**
 * 要素と同じツリー（Shadow Root の中なら Shadow Root）でフォーカスを持つ要素を返す。
 *
 * Shadow Root の中では document.activeElement がホスト要素になるため、Shadow Root の activeElement を見る
 */
const getActiveElement = (node: Node): Element | null => {
  const root = node.getRootNode();
  if (root instanceof ShadowRoot) {
    return root.activeElement;
  }
  return node.ownerDocument?.activeElement ?? null;
};

const focusFirstInput = (inputArea: HTMLElement): boolean => {
  const element = inputArea.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
  if (!element) {
    return false;
  }
  element.focus({ preventScroll: true });
  if (getActiveElement(element) !== element) {
    return false;
  }
  if (
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLInputElement && CARET_INPUT_TYPES.includes(element.type))
  ) {
    const length = element.value.length;
    element.setSelectionRange(length, length);
  }
  return true;
};

/**
 * 入力欄が描画され次第フォーカスする
 *
 * 入力欄はフィールド情報の取得等でサスペンドすることがあり、マウント直後に存在するとは限らない。
 * それまではエディタ自身にフォーカスを置き、Esc 等のキー操作を受け付けられるようにする。
 * フッターのボタンも tabindex を持つため、探索は入力欄の領域に限定する
 *
 * @param container フォーカスを受け付けるエディタ全体(tabIndex=-1)
 * @param inputArea 入力コンポーネントを描画する領域
 */
export const useInlineEditorAutoFocus = (
  container: HTMLElement | null,
  inputArea: HTMLElement | null,
  saving: boolean
) => {
  useEffect(() => {
    if (!container || !inputArea || saving) {
      return;
    }
    // 保存中は入力を無効化しておりフォーカスが外れるため、保存に失敗して再編集となった場合にも戻す。
    // 保存ボタン等フッターにフォーカスが残っている場合も、再編集できるよう入力欄へ戻す
    if (inputArea.contains(getActiveElement(inputArea))) {
      return;
    }
    container.focus({ preventScroll: true });
    if (focusFirstInput(inputArea)) {
      return;
    }
    const observer = new MutationObserver(() => {
      // 入力欄の描画前にユーザーが別の要素へフォーカスを移していれば奪わない
      if (getActiveElement(container) !== container || focusFirstInput(inputArea)) {
        observer.disconnect();
      }
    });
    observer.observe(inputArea, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [container, inputArea, saving]);
};
