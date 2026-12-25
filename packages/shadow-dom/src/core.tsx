import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { type ShadowRootContextValue, ShadowRootProvider } from './context';
import { createStyleSheet, lazyStyleSheet } from './style-sheet';
import { PLUGIN_CONFIG_FONT_CSS } from './web-font';

/** ホスト要素に付ける属性。値はマウント時に指定したキー */
export const HOST_ATTRIBUTE = 'data-rb-plugin';
/** アプリ本体を描画する要素のクラス名 */
export const ROOT_CLASS_NAME = 'rb-root';
/** ポータルの出力先の要素のクラス名 */
export const PORTAL_CLASS_NAME = 'rb-portal';

/**
 * キーボードイベントをホスト要素より外に伝えるかどうか。
 * - true: すべて止める
 * - 'editable': 入力欄（input / textarea / select / contenteditable）で起きたものだけ止める
 * - false: 止めない
 */
export type KeyboardIsolation = boolean | 'editable';

const ISOLATED_EVENT_TYPES = ['keydown', 'keyup', 'keypress'] as const;
const EDITABLE_SELECTOR = 'input, textarea, select, [role="combobox"], [role="textbox"]';

export const getFontStyleSheet = lazyStyleSheet(PLUGIN_CONFIG_FONT_CSS);

function stopPropagation(event: Event): void {
  event.stopPropagation();
}

function stopPropagationFromEditable(event: Event): void {
  const origin = event.composedPath()[0];
  if (
    origin instanceof HTMLElement &&
    (origin.isContentEditable || origin.matches(EDITABLE_SELECTOR))
  ) {
    event.stopPropagation();
  }
}

export function attachKeyboardIsolation(
  host: HTMLElement,
  isolateKeyboardEvents: KeyboardIsolation
): void {
  if (!isolateKeyboardEvents) {
    return;
  }
  const listener =
    isolateKeyboardEvents === 'editable' ? stopPropagationFromEditable : stopPropagation;
  for (const type of ISOLATED_EVENT_TYPES) {
    host.addEventListener(type, listener);
  }
}

export function findHost(container: HTMLElement, key: string): HTMLElement | undefined {
  return Array.from(container.children).find(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getAttribute(HOST_ATTRIBUTE) === key
  );
}

export function unmountDisconnectedMounts<T extends { unmount(): void }>(
  mountsByHost: Map<HTMLElement, T>
): void {
  for (const [host, mount] of mountsByHost) {
    if (!host.isConnected) {
      mount.unmount();
    }
  }
}

export function resolveCssStrings(css: string | readonly string[] | undefined): CSSStyleSheet[] {
  if (css === undefined) {
    return [];
  }
  const list = Array.isArray(css) ? css : [css];
  return list.map((text) => createStyleSheet(text));
}

export function resolveConfigContainer(rootId = 'settings', errorMessage?: string): HTMLElement {
  const container = document.getElementById(rootId);
  if (!container) {
    throw new Error(errorMessage ?? `ルート要素(id="${rootId}")が見つかりませんでした`);
  }
  return container;
}

export function clearNonHostChildren(container: HTMLElement): void {
  for (const node of Array.from(container.childNodes)) {
    if (!(node instanceof Element && node.hasAttribute(HOST_ATTRIBUTE))) {
      node.remove();
    }
  }
}

export interface ShadowCoreHandle {
  readonly host: HTMLElement;
  readonly shadowRoot: ShadowRoot;
  readonly rootElement: HTMLElement;
  readonly portalElement: HTMLElement;
  readonly root: Root;
  readonly context: ShadowRootContextValue;
  render(node: ReactNode): void;
  unmount(): void;
}

export interface CreateShadowCoreOptions {
  container: HTMLElement;
  key: string;
  styleSheets: readonly CSSStyleSheet[];
  isolateKeyboardEvents: KeyboardIsolation;
  configureHost?: (host: HTMLElement) => void;
  createNodeWrapper?: (shadowRoot: ShadowRoot) => (node: ReactNode) => ReactNode;
  onUnmount?: (host: HTMLElement) => void;
}

export function createShadowCore(options: CreateShadowCoreOptions): ShadowCoreHandle {
  const {
    container,
    key,
    styleSheets,
    isolateKeyboardEvents,
    configureHost,
    createNodeWrapper,
    onUnmount,
  } = options;

  const host = document.createElement('div');
  host.setAttribute(HOST_ATTRIBUTE, key);
  configureHost?.(host);

  const shadowRoot = host.attachShadow({ mode: 'open' });
  shadowRoot.adoptedStyleSheets = [...styleSheets];

  const rootElement = document.createElement('div');
  rootElement.className = ROOT_CLASS_NAME;
  const portalElement = document.createElement('div');
  portalElement.className = PORTAL_CLASS_NAME;
  shadowRoot.append(rootElement, portalElement);

  attachKeyboardIsolation(host, isolateKeyboardEvents);
  container.appendChild(host);

  const root = createRoot(rootElement);
  const context: ShadowRootContextValue = { shadowRoot, portalContainer: portalElement };
  const wrapNode = createNodeWrapper?.(shadowRoot);
  let isUnmounted = false;

  return {
    host,
    shadowRoot,
    rootElement,
    portalElement,
    root,
    context,
    render(node) {
      if (isUnmounted) {
        return;
      }
      const wrapped = wrapNode ? wrapNode(node) : node;
      root.render(<ShadowRootProvider value={context}>{wrapped}</ShadowRootProvider>);
    },
    unmount() {
      if (isUnmounted) {
        return;
      }
      isUnmounted = true;
      onUnmount?.(host);
      root.unmount();
      host.remove();
    },
  };
}
