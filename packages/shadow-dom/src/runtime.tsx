import type { ReactNode } from 'react';
import {
  clearNonHostChildren,
  createShadowCore,
  findHost,
  getFontStyleSheet,
  HOST_ATTRIBUTE,
  type KeyboardIsolation,
  PORTAL_CLASS_NAME,
  ROOT_CLASS_NAME,
  resolveConfigContainer,
  resolveCssStrings,
  unmountDisconnectedMounts,
} from './core';
import { getBaseStyleSheet, lazyStyleSheet } from './style-sheet';

export {
  type ShadowRootContextValue,
  ShadowRootProvider,
  usePortalContainer,
  useShadowRootContext,
} from './context';
export { createStyleSheet, getBaseStyleSheet, lazyStyleSheet } from './style-sheet';
export { HOST_ATTRIBUTE, type KeyboardIsolation, PORTAL_CLASS_NAME, ROOT_CLASS_NAME };

/** ホスト要素に付けるサーフェス属性（config / desktop） */
export const SURFACE_ATTRIBUTE = 'data-surface';
/** ホスト要素に付けるテーマ属性（light / dark） */
export const THEME_ATTRIBUTE = 'data-theme';

export type ShadowSurface = 'config' | 'desktop';
export type ShadowTheme = 'light' | 'dark';

const getInlineHostStyleSheet = lazyStyleSheet(
  `@layer reset { :host { display: inline-flex !important; vertical-align: middle !important; align-items: center !important; } }
@layer base { .rb-root { display: inline-flex; align-items: center; } }`
);

export interface ShadowRootMountOptions {
  /** ホスト要素を追加する先（kintone のスペース・#settings・document.body 等） */
  container: HTMLElement;
  /** プラグイン・マウントポイントを識別する一意キー */
  key: string;
  /** 描画サーフェス（既定: `'desktop'`） */
  surface?: ShadowSurface;
  /** テーマ（既定: `'light'`） */
  theme?: ShadowTheme;
  /** 共通スタイルシートの後ろに追加する CSS 文字列 */
  css?: string | readonly string[];
  /** 共通スタイルシートの後ろに追加する CSSStyleSheet */
  styleSheets?: readonly CSSStyleSheet[];
  /**
   * キーボードイベントのホスト境界隔離。
   * 既定値は `surface === 'config' ? false : 'editable'`。
   */
  isolateKeyboardEvents?: KeyboardIsolation;
  /** ヘッダーメニュースペース等でインライン要素として配置する場合 true */
  inlineHost?: boolean;
}

export interface ShadowRootMount {
  readonly host: HTMLElement;
  readonly shadowRoot: ShadowRoot;
  readonly rootElement: HTMLElement;
  readonly portalElement: HTMLElement;
  setTheme(theme: ShadowTheme): void;
  setSurface(surface: ShadowSurface): void;
  render(node: ReactNode): void;
  unmount(): void;
}

const mountsByHost = new Map<HTMLElement, ShadowRootMount>();

/**
 * Emotion に依存しない純粋な Shadow Root マウント基盤。
 *
 * - `adoptedStyleSheets` でスタイルシートをゼロコピー共有する
 * - `data-surface` / `data-theme` をホスト要素へ付与し、`--rb-*` トークンを自動切替する
 * - 同一 container + key で再実行されても冪等に既存マウントを返し、切断済みホストは自動回収する
 */
export function mountShadowRoot(options: ShadowRootMountOptions): ShadowRootMount {
  unmountDisconnectedMounts(mountsByHost);

  const existingHost = findHost(options.container, options.key);
  if (existingHost) {
    const existing = mountsByHost.get(existingHost);
    if (existing) {
      if (options.surface) {
        existing.setSurface(options.surface);
      }
      if (options.theme) {
        existing.setTheme(options.theme);
      }
      return existing;
    }
    existingHost.remove();
  }

  return createMount(options);
}

export interface RenderShadowConfigOptions {
  /** config.html の描画先要素 ID（既定: `'settings'`） */
  rootId?: string;
  /** 描画先要素が見つからない場合のエラーメッセージ */
  errorMessage?: string;
  /** プラグインを識別するキー（プラグイン ID 推奨） */
  key: string;
  /** テーマ（既定: `'light'`） */
  theme?: ShadowTheme;
  /** 共通スタイルシートの後ろに追加する CSS 文字列 */
  css?: string | readonly string[];
  /** 共通スタイルシートの後ろに追加する CSSStyleSheet */
  styleSheets?: readonly CSSStyleSheet[];
}

/**
 * 設定画面を Emotion 非依存の Shadow Root へ描画する（`data-surface="config"`）。
 */
export function renderShadowConfig(
  app: ReactNode,
  options: RenderShadowConfigOptions
): ShadowRootMount {
  const { rootId = 'settings', errorMessage, key, theme = 'light', css, styleSheets } = options;
  const container = resolveConfigContainer(rootId, errorMessage);
  clearNonHostChildren(container);

  const mount = mountShadowRoot({
    container,
    key,
    surface: 'config',
    theme,
    css,
    styleSheets,
    isolateKeyboardEvents: false,
  });
  mount.render(app);
  return mount;
}

export interface RenderShadowDesktopOptions extends Omit<ShadowRootMountOptions, 'surface'> {}

/**
 * デスクトップ画面を Emotion 非依存の Shadow Root へ描画する（`data-surface="desktop"`）。
 */
export function renderShadowDesktop(
  app: ReactNode,
  options: RenderShadowDesktopOptions
): ShadowRootMount {
  const mount = mountShadowRoot({
    ...options,
    surface: 'desktop',
  });
  mount.render(app);
  return mount;
}

/**
 * Shadow Root の境界を越えて、現在フォーカスされている最深部の要素を返す。
 */
export function getDeepActiveElement(root: Document | ShadowRoot = document): Element | null {
  let active = root.activeElement;
  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

/**
 * `event.composedPath()` を使い、Shadow DOM 境界を跨いだイベントが指定ノード内で発生したかを判定する。
 */
export function isEventInside(event: Event, container: Node | null): boolean {
  if (!container) {
    return false;
  }
  return event.composedPath().includes(container);
}

function createMount(options: ShadowRootMountOptions): ShadowRootMount {
  const {
    container,
    key,
    surface = 'desktop',
    theme = 'light',
    css,
    styleSheets = [],
    isolateKeyboardEvents = surface === 'config' ? false : 'editable',
    inlineHost = false,
  } = options;

  const baseSheets: CSSStyleSheet[] = [getBaseStyleSheet()];
  if (surface === 'config') {
    baseSheets.push(getFontStyleSheet());
  }
  if (inlineHost) {
    baseSheets.push(getInlineHostStyleSheet());
  }

  const core = createShadowCore({
    container,
    key,
    styleSheets: [...baseSheets, ...resolveCssStrings(css), ...styleSheets],
    isolateKeyboardEvents,
    configureHost: (host) => {
      host.setAttribute(SURFACE_ATTRIBUTE, surface);
      host.setAttribute(THEME_ATTRIBUTE, theme);
    },
    onUnmount: (host) => {
      mountsByHost.delete(host);
    },
  });

  const mount: ShadowRootMount = {
    host: core.host,
    shadowRoot: core.shadowRoot,
    rootElement: core.rootElement,
    portalElement: core.portalElement,
    setTheme(nextTheme) {
      core.host.setAttribute(THEME_ATTRIBUTE, nextTheme);
    },
    setSurface(nextSurface) {
      core.host.setAttribute(SURFACE_ATTRIBUTE, nextSurface);
    },
    render: core.render,
    unmount: core.unmount,
  };

  mountsByHost.set(core.host, mount);
  return mount;
}
