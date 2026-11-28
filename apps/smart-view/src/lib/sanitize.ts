import DOMPurify from 'dompurify';

/**
 * 無害化の結果を保持する件数の上限
 *
 * 検索のたびに行が入れ替わり、同じ値のセルが何度もマウントされるため、結果を再利用する。
 * 1ページ分の行数(最大数百件)を十分に上回る件数を保持する
 */
const CACHE_LIMIT = 1000;

const cache = new Map<string, string>();

/**
 * スクリプトを伴わなくても、ページ全体の見た目の改変や入力情報の詐取に使えるため許可しない要素
 *
 * DOMPurify の既定ではフォーム部品や style 要素も許可されるが、リッチエディターの書式には不要
 */
const FORBIDDEN_TAGS = ['style', 'form', 'input', 'button', 'textarea', 'select', 'dialog'];

/**
 * 他の要素に重ねて表示できるため、インラインスタイルから取り除く配置方法
 *
 * リッチエディターの書式(文字色・背景色・配置など)では使われない
 */
const OVERLAY_POSITIONS = ['fixed', 'absolute', 'sticky'];

const SANITIZE_CONFIG = {
  // リッチエディターは SVG・MathML を出力しない。許可すると HTML 要素向けの対策をすり抜けられるため無効にする
  USE_PROFILES: { html: true },
  ADD_ATTR: ['target'],
  FORBID_TAGS: FORBIDDEN_TAGS,
  FORBID_ATTR: ['formaction'],
};

let purifier: ReturnType<typeof DOMPurify> | null = null;

const getPurifier = () => {
  if (purifier) {
    return purifier;
  }
  // 他のコードが既定のインスタンスに追加したフックの影響を受けないよう、専用のインスタンスを使う
  purifier = DOMPurify(window);
  purifier.addHook('afterSanitizeAttributes', (node) => {
    // 別のウィンドウで開くリンクから元ページを操作されないようにする(reverse tabnabbing 対策)。
    // 名前付きのウィンドウ(target="foo" 等)はブラウザが暗黙に noopener としないため、値を問わず付与する
    if (node.hasAttribute('target')) {
      node.setAttribute('rel', 'noopener noreferrer');
    }
    // 一覧の上に重ねて偽の画面を表示されないよう、要素を浮かせる配置を取り除く
    const { style } = node as Partial<ElementCSSInlineStyle>;
    if (style && OVERLAY_POSITIONS.includes(style.position)) {
      style.removeProperty('position');
      if (!node.getAttribute('style')?.trim()) {
        node.removeAttribute('style');
      }
    }
  });
  return purifier;
};

/**
 * リッチエディターフィールドの値(HTML)を、表示用に無害化する
 *
 * リッチエディターの値は REST API 経由で任意の HTML を保存できるため、
 * スクリプトの実行につながる要素・属性(script、イベントハンドラ、javascript: スキーム等)に加え、
 * 画面の偽装に使える要素・配置を取り除く
 */
export const sanitizeRichText = (html: string): string => {
  const cached = cache.get(html);
  if (cached !== undefined) {
    return cached;
  }
  const sanitized = getPurifier().sanitize(html, SANITIZE_CONFIG);
  if (cache.size >= CACHE_LIMIT) {
    // Map は挿入順を保持するため、先頭が最も古いエントリになる
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(html, sanitized);
  return sanitized;
};
