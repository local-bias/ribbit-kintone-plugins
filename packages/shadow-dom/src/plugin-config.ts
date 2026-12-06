import type { ReactNode } from 'react';
import { HOST_ATTRIBUTE, mountShadowApp, type ShadowMount } from './mount';
import { createStyleSheet, lazyStyleSheet } from './style-sheet';
import { PLUGIN_CONFIG_FONT_CSS } from './web-font';

const getFontStyleSheet = lazyStyleSheet(PLUGIN_CONFIG_FONT_CSS);

export interface PluginConfigMountOptions {
  /** config.html の描画先（#settings） */
  container: HTMLElement;
  /** プラグインを識別するキー（プラグインIDを推奨） */
  key: string;
  /** 共通のスタイルシートの後ろに追加するスタイルシート（Tailwind など） */
  styleSheets?: readonly CSSStyleSheet[];
}

export interface RenderPluginConfigOptions {
  /** config.html の描画先要素 ID（既定: `'settings'`） */
  rootId?: string;
  /** 描画先要素が見つからない場合のエラーメッセージ */
  errorMessage?: string;
  /** プラグインを識別するキー（プラグインIDを推奨） */
  key: string;
  /** 共通のスタイルシートの後ろに追加する CSS 文字列（`?inline` import など） */
  css?: string | readonly string[];
  /** 共通のスタイルシートの後ろに追加するスタイルシート */
  styleSheets?: readonly CSSStyleSheet[];
}

/**
 * kintone プラグインの設定画面を Shadow Root の中に描画する。
 *
 * - config.html に置いている「読み込み中」の表示など、ホスト要素以外の中身を取り除いてから描画する。
 *   すでにあるホスト要素は残すので、何度呼んでも既存のマウントが返り、状態を保つ
 * - キーボードイベントはホスト要素で止めない。設定画面ではこれまでも外に伝わっていて、
 *   止めると document で keydown を受ける dnd-kit の KeyboardSensor（サイドバーの並べ替え）が動かなくなる
 * - 文字のフォントを Noto Sans JP（ウェブフォント）にする。フォント自体はマニフェストで読み込む（web-font.ts）
 */
export function mountPluginConfig(options: PluginConfigMountOptions): ShadowMount {
  const { container, key, styleSheets = [] } = options;
  for (const node of Array.from(container.childNodes)) {
    if (!(node instanceof Element && node.hasAttribute(HOST_ATTRIBUTE))) {
      node.remove();
    }
  }
  return mountShadowApp({
    container,
    key,
    styleSheets: [getFontStyleSheet(), ...styleSheets],
    isolateKeyboardEvents: false,
  });
}

/**
 * config.html の描画先要素（既定: `#settings`）を取得し、
 * Shadow Root 内へ設定画面 React アプリを描画します。
 */
export function renderPluginConfig(
  app: ReactNode,
  options: RenderPluginConfigOptions
): ShadowMount {
  const { rootId = 'settings', errorMessage, key, css, styleSheets = [] } = options;
  const container = document.getElementById(rootId);
  if (!container) {
    throw new Error(errorMessage ?? `ルート要素(id="${rootId}")が見つかりませんでした`);
  }
  const cssList = css === undefined ? [] : Array.isArray(css) ? css : [css];
  const resolvedStyleSheets = [...cssList.map((text) => createStyleSheet(text)), ...styleSheets];
  const mount = mountPluginConfig({
    container,
    key,
    styleSheets: resolvedStyleSheets,
  });
  mount.render(app);
  return mount;
}
