/**
 * プラグインの設定画面で使うウェブフォント（Noto Sans JP）のファミリー名。
 *
 * - フォントは CDN の common/fonts/noto-sans-jp.css を各プラグインのマニフェストで読み込み、
 *   外側の document に登録する。@font-face は Shadow Root の中に書いても無視されるため
 * - 外側の document に登録しても、このファミリー名を指定した要素にしか当たらない。
 *   kintone や顧客の CSS が "Noto Sans JP" を指定していても影響しないよう、独自の名前にしている
 * - CSS は scripts/build-web-fonts.ts で、このファミリー名に書き換えて出力する
 */
export const PLUGIN_CONFIG_FONT_FAMILY = 'RB Noto Sans JP';

/** ウェブフォントを読み込めないときのフォント */
const SYSTEM_FONT_FAMILY =
  'system-ui, -apple-system, "Segoe UI", "Hiragino Sans", "Hiragino Kaku Gothic ProN", Meiryo, sans-serif';

/**
 * 設定画面の Shadow Root で、文字のフォントをウェブフォントにするスタイル。
 *
 * Shadow Root の中のフォントは、base.css で kintone の画面から受け継ぐようにしている。
 * 設定画面だけはそれを上書きし、ウェブフォントにする。
 * --rb-font-family は Tailwind の設定（@repo/tailwindcss の config.css）からも参照する。
 */
export const PLUGIN_CONFIG_FONT_CSS = `@layer tokens {
  :host {
    --rb-font-family: "${PLUGIN_CONFIG_FONT_FAMILY}", ${SYSTEM_FONT_FAMILY};
  }
}

@layer base {
  .rb-root,
  .rb-portal {
    font-family: var(--rb-font-family);
  }
}`;
