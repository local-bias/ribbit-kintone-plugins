import type { DialogController } from './controller';
import type { OverlayDialog } from './overlay-dialog';
import type { StepItem } from './types';

/** `key:status key:status ...` の形に潰して、ステップ状態をまとめて検証しやすくする。 */
export function stepStatuses(items: StepItem[]): string {
  return items.map((s) => `${s.key}:${s.status}`).join(' ');
}

/** `<konomi-dialog-v8>` を DOM に挿し、テスト終了時に片付けるためのハンドルを返す。 */
export async function mountDialog(controller: DialogController): Promise<{
  el: OverlayDialog;
  root: ShadowRoot;
  /** 再描画を待ってから Shadow DOM を問い合わせる。 */
  update: () => Promise<ShadowRoot>;
  cleanup: () => void;
}> {
  await import('./overlay-dialog');
  const el = document.createElement('konomi-dialog-v8') as OverlayDialog;
  el.controller = controller;
  document.body.appendChild(el);
  await el.updateComplete;

  const root = el.renderRoot as ShadowRoot;
  return {
    el,
    root,
    update: async () => {
      await el.updateComplete;
      return el.renderRoot as ShadowRoot;
    },
    cleanup: () => el.remove(),
  };
}

/** Shadow DOM 内のテキストを取得する (存在しなければ null)。 */
export function text(root: ShadowRoot, selector: string): string | null {
  return root.querySelector(selector)?.textContent?.trim() ?? null;
}

/**
 * happy-dom には Popover API が無い。`showPopover`/`hidePopover` と `:popover-open` を
 * 最小限だけ模して、トップレイヤーに載せる/降ろす呼び出しを検証できるようにする。
 * 返り値の関数で元に戻す。`order` は showPopover された順 (= トップレイヤーの積み順)。
 */
export function installPopoverStub(): { order: HTMLElement[]; restore: () => void } {
  const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
  const originalMatches = Element.prototype.matches;
  const order: HTMLElement[] = [];

  proto.showPopover = function (this: HTMLElement) {
    if (order.includes(this)) throw new DOMException('already showing', 'InvalidStateError');
    order.push(this);
  };
  proto.hidePopover = function (this: HTMLElement) {
    const i = order.indexOf(this);
    if (i < 0) throw new DOMException('not showing', 'InvalidStateError');
    order.splice(i, 1);
  };
  Element.prototype.matches = function (this: Element, selector: string) {
    if (selector === ':popover-open') return order.includes(this as HTMLElement);
    return originalMatches.call(this, selector);
  } as typeof Element.prototype.matches;

  return {
    order,
    restore: () => {
      delete proto.showPopover;
      delete proto.hidePopover;
      Element.prototype.matches = originalMatches;
    },
  };
}
