// ─── Custom element registration ───────────────────────────────

import { VERSION } from './version';

/**
 * このライブラリの要素クラスに付ける印。値は登録したコピーのバージョン。
 * 同じタグを別のコピー (同じ major) が先に登録していた場合と、
 * 無関係なライブラリが先に登録していた場合を見分けるのに使う。
 */
const ELEMENT_MARK = Symbol.for('@konomi-app/ui:element');

/** タグの先取り・バージョン違いの警告は、1タグにつき1回だけ出す。 */
const warnedTags = new Set<string>();

function markOf(ctor: CustomElementConstructor): string | undefined {
  return (ctor as unknown as Record<symbol, string | undefined>)[ELEMENT_MARK];
}

/**
 * 同じ major の別バージョンが先に要素を登録していた場合。そのタグの要素は全部
 * 先に来たバージョンの描画になるので、後の版で増えた表示が出ないことがある。
 * 壊れはしないが、黙っていると原因が追えないので一度だけ知らせる。
 */
function warnVersionMismatch(tag: string, registeredVersion: string): void {
  if (warnedTags.has(tag)) return;
  warnedTags.add(tag);
  console.warn(
    `[@konomi-app/ui@${VERSION}] <${tag}> is already defined by @konomi-app/ui@${registeredVersion} ` +
      '(another copy bundled into this page). Every <' +
      tag +
      `> renders with ${registeredVersion}, so features added after it may not appear. ` +
      'Align the versions of the bundled copies to avoid this.'
  );
}

function warnForeignElement(tag: string): void {
  if (warnedTags.has(tag)) return;
  warnedTags.add(tag);
  console.warn(
    `[@konomi-app/ui@${VERSION}] <${tag}> is already defined by something other than ` +
      '@konomi-app/ui, so this library cannot render into it. ' +
      'Another script on the page registered the same tag name first.'
  );
}

/**
 * 要素を登録する。
 *
 * - 未登録なら登録する
 * - 同じ major の別コピーが登録済みなら、その要素クラスを全員で使う (想定どおり)。
 *   バージョンが違うときだけ一度警告する
 * - 無関係な要素が登録済みなら警告する (ダイアログやトーストが黙って出なくなるため)
 */
export function defineElement(tag: string, ctor: CustomElementConstructor): void {
  if (markOf(ctor) === undefined) {
    Object.defineProperty(ctor, ELEMENT_MARK, { value: VERSION });
  }
  if (typeof customElements === 'undefined') return;

  const existing = customElements.get(tag);
  if (!existing) {
    customElements.define(tag, ctor);
    return;
  }
  if (existing === ctor) return;
  const registeredVersion = markOf(existing);
  if (registeredVersion === undefined) {
    warnForeignElement(tag);
  } else if (registeredVersion !== VERSION) {
    warnVersionMismatch(tag, registeredVersion);
  }
}

/** `el` がこのライブラリ (どのコピーでもよい) の要素かどうか。 */
export function isLibraryElement(el: Element): boolean {
  return markOf(el.constructor as CustomElementConstructor) !== undefined;
}

/** 登録済みの要素がこのライブラリのものでないとき、警告を出して false を返す。 */
export function ensureLibraryElement(el: Element, tag: string): boolean {
  if (isLibraryElement(el)) return true;
  warnForeignElement(tag);
  return false;
}
