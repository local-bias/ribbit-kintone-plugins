/**
 * ページのスクロールロック。
 *
 * ロック対象はページに1つしかない資源なのに、ダイアログ要素は同時に複数存在しうる
 * (シングルトンの `dialog` と `new DialogController()` の独自インスタンスの併用、
 * 別々にバンドルされたこのライブラリの複数コピーの同居など)。
 *
 * 各要素が自前で「元の overflow」を覚えると、2つ目の要素が1つ目のロック値
 * ('hidden') を「元の値」として保存してしまい、閉じたあとに 'hidden' が復元されて
 * ページが二度とスクロールできなくなる。そこで所有者を数え、最初の acquire と
 * 最後の release だけがページに触る。
 *
 * 帳簿 (カウントと保存値) はモジュール変数ではなくページ全体で共有する。
 * モジュール変数だとコピーごとに帳簿が分かれ、上と同じ壊れ方をコピー間で起こすため。
 *
 * 触るのは `<html>` の overflow。v7 以前は `<body>` の overflow を各コピーが独自に
 * 保存・復元していたので、同じプロパティを触ると v7 と同居したときに同じ壊れ方をする。
 * `<html>` と `<body>` のどちらが hidden でもビューポートはスクロールしないので、
 * 別のプロパティを使えば互いの保存・復元が干渉しない。
 *
 * overflow: hidden はページのスクロールバーを消すので、常設のスクロールバーがある環境
 * (Windows など) ではその幅だけページが横にずれる。ロック中だけ `scrollbar-gutter: stable`
 * でスクロールバーの溝を残し、ずれを防ぐ。もともとスクロールバーが無いページで溝を足すと
 * 逆にずれるので、スクロールバーが出ているときだけ足す。
 *
 * ロックそのもの (overflow: hidden) をやめないのは、ダイアログが `showModal()` ではなく
 * popover なので背面が inert にならず、backdrop の `overscroll-behavior: contain` が
 * スクロールしない要素にも効くかどうかがブラウザ次第 (Safari は未対応) だから。
 */

import { getShared } from './shared-global';

/** 共有帳簿の名前 (コピー間のプロトコル)。フィールドの追加だけで広げ、`@1` は上げない。 */
export const SCROLL_LOCK_STORE = 'scroll-lock@1';

interface ScrollLockStore {
  count: number;
  /** 最初の acquire 時点の `<html>` の `style.overflow`。誰もロックしていない間は null。 */
  saved: string | null;
  /**
   * 溝を足したときだけ、その前の `<html>` の `style.scrollbarGutter`。足していなければ null。
   * 後から足したフィールドなので、古いコピーが作った帳簿には無い (undefined = 足していない)。
   * 古いコピーが最後の release をすると `stable` が残り、そのあとページがスクロール不要に
   * なっても溝の幅だけ右端が空く (内容は隠れない)。古いコピーはこの値を片付けないので、
   * 次に新しいコピーが最後の release をしたとき、溝を足す前の値に戻る。
   */
  savedGutter?: string | null;
}

function store(): ScrollLockStore {
  return getShared<ScrollLockStore>(SCROLL_LOCK_STORE, () => ({ count: 0, saved: null }));
}

function target(): HTMLElement {
  return document.documentElement;
}

/** ルートに常設のスクロールバーが出ているか (オーバーレイ型のスクロールバーは幅 0)。 */
function hasRootScrollbar(): boolean {
  return window.innerWidth - target().clientWidth > 0;
}

export function acquireScrollLock(): void {
  const s = store();
  if (s.count === 0) {
    const style = target().style;
    s.saved = style.overflow;
    s.savedGutter = null;
    if (hasRootScrollbar()) {
      s.savedGutter = style.scrollbarGutter;
      style.scrollbarGutter = 'stable';
    }
    style.overflow = 'hidden';
  }
  s.count++;
}

export function releaseScrollLock(): void {
  const s = store();
  // 二重解放でカウントが負に沈むと、以降の release が効かなくなる。
  if (s.count === 0) return;
  s.count--;
  if (s.count === 0) {
    const style = target().style;
    style.overflow = s.saved ?? '';
    s.saved = null;
    if (s.savedGutter != null) style.scrollbarGutter = s.savedGutter;
    s.savedGutter = null;
  }
}

/** 現在のロック保持数 (テスト用)。 */
export function scrollLockCount(): number {
  return store().count;
}
