import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { type ShadowRootContextValue, ShadowRootProvider } from './context';
import { createStyleSheet, getBaseStyleSheet, lazyStyleSheet } from './style-sheet';
import { PLUGIN_CONFIG_FONT_CSS } from './web-font';

export {
  type ShadowRootContextValue,
  ShadowRootProvider,
  usePortalContainer,
  useShadowRootContext,
} from './context';
export { createStyleSheet, getBaseStyleSheet, lazyStyleSheet } from './style-sheet';

/** ホスト要素に付ける識別属性 */
export const HOST_ATTRIBUTE = 'data-rb-plugin';
/** ホスト要素に付けるサーフェス属性（config / desktop） */
export const SURFACE_ATTRIBUTE = 'data-surface';
/** ホスト要素に付けるテーマ属性（light / dark） */
export const THEME_ATTRIBUTE = 'data-theme';
/** アプリ本体を描画する要素のクラス名 */
export const ROOT_CLASS_NAME = 'rb-root';
/** ポータルの出力先の要素のクラス名 */
export const PORTAL_CLASS_NAME = 'rb-portal';

export type ShadowSurface = 'config' | 'desktop';
export type ShadowTheme = 'light' | 'dark';
export type KeyboardIsolation = boolean | 'editable';

const ISOLATED_EVENT_TYPES = ['keydown', 'keyup', 'keypress'] as const;
const EDITABLE_SELECTOR = 'input, textarea, select, [role="combobox"], [role="textbox"]';

const getFontStyleSheet = lazyStyleSheet(PLUGIN_CONFIG_FONT_CSS);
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
  unmountDisconnected();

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
  const container = document.getElementById(rootId);
  if (!container) {
    throw new Error(errorMessage ?? `ルート要素(id="${rootId}")が見つかりませんでした`);
  }

  for (const node of Array.from(container.childNodes)) {
    if (!(node instanceof Element && node.hasAttribute(HOST_ATTRIBUTE))) {
      node.remove();
    }
  }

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

function unmountDisconnected(): void {
  for (const [host, mount] of mountsByHost) {
    if (!host.isConnected) {
      mount.unmount();
    }
  }
}

function findHost(container: HTMLElement, key: string): HTMLElement | undefined {
  return Array.from(container.children).find(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getAttribute(HOST_ATTRIBUTE) === key
  );
}

function resolveCssStrings(css: string | readonly string[] | undefined): CSSStyleSheet[] {
  if (css === undefined) {
    return [];
  }
  const list = Array.isArray(css) ? css : [css];
  return list.map((text) => createStyleSheet(text));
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

  const host = document.createElement('div');
  host.setAttribute(HOST_ATTRIBUTE, key);
  host.setAttribute(SURFACE_ATTRIBUTE, surface);
  host.setAttribute(THEME_ATTRIBUTE, theme);

  const shadowRoot = host.attachShadow({ mode: 'open' });
  const baseSheets: CSSStyleSheet[] = [getBaseStyleSheet()];
  if (surface === 'config') {
    baseSheets.push(getFontStyleSheet());
  }
  if (inlineHost) {
    baseSheets.push(getInlineHostStyleSheet());
  }
  shadowRoot.adoptedStyleSheets = [...baseSheets, ...resolveCssStrings(css), ...styleSheets];

  const rootElement = document.createElement('div');
  rootElement.className = ROOT_CLASS_NAME;
  const portalElement = document.createElement('div');
  portalElement.className = PORTAL_CLASS_NAME;
  shadowRoot.append(rootElement, portalElement);

  if (isolateKeyboardEvents) {
    const listener =
      isolateKeyboardEvents === 'editable' ? stopPropagationFromEditable : stopPropagation;
    for (const type of ISOLATED_EVENT_TYPES) {
      host.addEventListener(type, listener);
    }
  }

  container.appendChild(host);

  const root = createRoot(rootElement);
  const context: ShadowRootContextValue = { shadowRoot, portalContainer: portalElement };
  let isUnmounted = false;

  const mount: ShadowRootMount = {
    host,
    shadowRoot,
    rootElement,
    portalElement,
    setTheme(nextTheme) {
      host.setAttribute(THEME_ATTRIBUTE, nextTheme);
    },
    setSurface(nextSurface) {
      host.setAttribute(SURFACE_ATTRIBUTE, nextSurface);
    },
    render(node) {
      if (isUnmounted) {
        return;
      }
      root.render(<ShadowRootProvider value={context}>{node}</ShadowRootProvider>);
    },
    unmount() {
      if (isUnmounted) {
        return;
      }
      isUnmounted = true;
      mountsByHost.delete(host);
      root.unmount();
      host.remove();
    },
  };

  mountsByHost.set(host, mount);
  return mount;
}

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
