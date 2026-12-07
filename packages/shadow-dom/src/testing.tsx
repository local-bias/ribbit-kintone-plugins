import { act, type ReactNode } from 'react';
import {
  mountShadowRoot,
  type ShadowRootMount,
  type ShadowSurface,
  type ShadowTheme,
} from './runtime';

export interface RenderInShadowOptions {
  key?: string;
  surface?: ShadowSurface;
  theme?: ShadowTheme;
  css?: string | readonly string[];
  styleSheets?: readonly CSSStyleSheet[];
  container?: HTMLElement;
}

export interface RenderInShadowResult {
  readonly host: HTMLElement;
  readonly shadowRoot: ShadowRoot;
  readonly rootElement: HTMLElement;
  readonly portalElement: HTMLElement;
  readonly mount: ShadowRootMount;
  rerender(node: ReactNode): void;
  unmount(): void;
  /**
   * 敵対的ホスト CSS（`html { font-size: 10px }` やグローバル上書き）を外部ドキュメントへ注入し、
   * 解除関数を返す。Shadow DOM の隔離回帰テストに利用する。
   */
  applyHostileHostStyles(): () => void;
}

let testKeySeq = 0;

/**
 * Vitest / happy-dom 上で React 要素を Shadow Root 内に描画する共通テストヘルパー。
 * `act()` でラップして警告を防ぎつつ、実環境と同じ `adoptedStyleSheets` 構成で検証できる。
 */
export function renderInShadow(
  node: ReactNode,
  options: RenderInShadowOptions = {}
): RenderInShadowResult {
  // React 19 の act() 環境フラグを有効化
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

  const ownsContainer = !options.container;
  const container = options.container ?? document.createElement('div');
  if (ownsContainer) {
    document.body.appendChild(container);
  }

  const key = options.key ?? `test-shadow-${++testKeySeq}`;
  const mount = mountShadowRoot({
    container,
    key,
    surface: options.surface ?? 'config',
    theme: options.theme ?? 'light',
    css: options.css,
    styleSheets: options.styleSheets,
  });

  act(() => {
    mount.render(node);
  });

  return {
    host: mount.host,
    shadowRoot: mount.shadowRoot,
    rootElement: mount.rootElement,
    portalElement: mount.portalElement,
    mount,
    rerender(nextNode) {
      act(() => {
        mount.render(nextNode);
      });
    },
    unmount() {
      act(() => {
        mount.unmount();
      });
      if (ownsContainer) {
        container.remove();
      }
    },
    applyHostileHostStyles() {
      const style = document.createElement('style');
      style.textContent = `
        html { font-size: 10px !important; }
        * { color: magenta !important; font-family: cursive !important; box-sizing: content-box !important; }
        button { background: yellow !important; border: 4px dashed red !important; }
      `;
      document.head.appendChild(style);
      return () => {
        style.remove();
      };
    },
  };
}
