// ─── Top layer (Popover API) ───────────────────────────────────
//
// z-index の比べ合いをやめ、ブラウザのトップレイヤーに載せる。トップレイヤーは
// 後から載せたものほど上に来るので、ページ側の z-index や `overflow`/`transform` を
// 持つ祖先に左右されない。
//
// `showModal()` ではなく `popover="manual"` を使う理由: modal な <dialog> を開くと
// その外側はすべて inert になる。トーストは別要素なので、ダイアログを開いている間は
// トーストのボタンが押せず、読み上げもされなくなってしまう。popover はトップレイヤーに
// 載るだけで周囲を inert にしない。モーダルとしてのフォーカス管理は従来どおり自前で行う。
//
// Popover API が無い環境では何もしない (従来の z-index で重なる)。

/**
 * ダイアログがトップレイヤーに載ったことを知らせるイベント (document で発火)。
 * トーストはこれを聞いて自分を載せ直し、ダイアログより上に戻る。
 * コピー間・major 間のプロトコルなので名前を変えないこと。
 */
export const TOP_LAYER_EVENT = 'konomi-ui:top-layer';

function supportsPopover(el: HTMLElement): boolean {
  return typeof el.showPopover === 'function' && typeof el.hidePopover === 'function';
}

function isShowing(el: HTMLElement): boolean {
  try {
    return el.matches(':popover-open');
  } catch {
    // `:popover-open` を知らないセレクタエンジン。Popover API 自体が無い環境と同じ扱い。
    return false;
  }
}

function canShow(el: HTMLElement): boolean {
  return supportsPopover(el) && el.isConnected && el.hasAttribute('popover');
}

/** トップレイヤーに載せる。今回新たに載せたときだけ true。 */
export function showInTopLayer(el: HTMLElement): boolean {
  if (!canShow(el) || isShowing(el)) return false;
  el.showPopover();
  return true;
}

/** トップレイヤーから降ろす。載っていなければ何もしない。 */
export function hideFromTopLayer(el: HTMLElement): void {
  if (!supportsPopover(el) || !isShowing(el)) return;
  el.hidePopover();
}

/** 載せ直して、トップレイヤーの最前面へ移す。 */
export function raiseInTopLayer(el: HTMLElement): void {
  if (!canShow(el)) return;
  if (isShowing(el)) el.hidePopover();
  el.showPopover();
}

export function announceTopLayer(): void {
  document.dispatchEvent(new Event(TOP_LAYER_EVENT));
}
