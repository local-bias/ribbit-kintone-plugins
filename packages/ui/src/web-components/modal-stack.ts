// ─── Open modal stack (page-global) ────────────────────────────
//
// 別々のダイアログ (シングルトンと独自インスタンス、別のコピー) が重なって開くことがある。
// 閉じたダイアログは開く前のフォーカス位置へ戻すが、下のダイアログが先に閉じたときに
// それをやると、まだ開いている上のダイアログからフォーカスを奪ってしまう
// (上のダイアログの Escape も Tab の循環も効かなくなる)。
//
// そこで開いている順をページ全体で持ち、フォーカスを戻すのは最前面が閉じたときだけにする。
// 下が先に閉じるときは、その戻り先を真上のダイアログに引き継ぐ — 真上のダイアログの戻り先は
// たいてい閉じる側の中にあり、閉じたあとには戻れないため。
//
// 共有の形 (`ModalEntry` のフィールド) はコピー間のプロトコル。フィールドの追加だけで広げ、
// 鍵の `@1` は上げない (上げると旧版と新版が別々の積みを持ってしまう)。

import { getShared } from './shared-global';

export interface ModalEntry {
  /** ダイアログ要素 (shadow host)。 */
  readonly owner: Element;
  /** 閉じたときにフォーカスを戻す先。下のダイアログから引き継がれて書き換わることがある。 */
  restoreTarget: HTMLElement | null;
}

interface ModalStackStore {
  entries: ModalEntry[];
}

function store(): ModalStackStore {
  return getShared<ModalStackStore>('modal-stack@1', () => ({ entries: [] }));
}

/** `node` が `owner` の中 (shadow tree も含む) にあるか。 */
function isInside(node: Node, owner: Element): boolean {
  let current: Node | null = node;
  while (current) {
    if (current === owner) return true;
    const root = current.getRootNode();
    current = current.parentNode ?? (root instanceof ShadowRoot ? root.host : null);
  }
  return false;
}

/** 開いたダイアログを最前面に積む。 */
export function pushModal(owner: Element, restoreTarget: HTMLElement | null): ModalEntry {
  const entry: ModalEntry = { owner, restoreTarget };
  const s = store();
  s.entries = [...s.entries, entry];
  return entry;
}

/**
 * 閉じたダイアログを取り除く。最前面だったら true (= 呼び出し側がフォーカスを戻す)。
 * 最前面でなければ、真上のダイアログの戻り先が自分の中を指しているときだけ、
 * 自分の戻り先をそちらに引き継ぐ。積まれていない entry は最前面扱い (従来どおり戻す)。
 */
export function popModal(entry: ModalEntry): boolean {
  const s = store();
  const index = s.entries.indexOf(entry);
  if (index < 0) return true;

  const isTop = index === s.entries.length - 1;
  if (!isTop) {
    const above = s.entries[index + 1];
    if (above?.restoreTarget && isInside(above.restoreTarget, entry.owner)) {
      above.restoreTarget = entry.restoreTarget;
    }
  }
  s.entries = s.entries.filter((e) => e !== entry);
  return isTop;
}

/** `entry` がいま最前面か。積まれていない entry は最前面扱い。 */
export function isTopModal(entry: ModalEntry): boolean {
  const entries = store().entries;
  return !entries.includes(entry) || entries[entries.length - 1] === entry;
}

/** 開いているダイアログの数 (テスト用)。 */
export function openModalCount(): number {
  return store().entries.length;
}
