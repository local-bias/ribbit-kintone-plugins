export type DesignerShortcutAction =
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'duplicate' }
  | { type: 'delete' }
  | { type: 'escape' }
  | { type: 'nudge'; dx: number; dy: number };

export type ResolveDesignerShortcutContext = {
  isDragging: boolean;
  selectedCount: number;
  readOnly: boolean;
  saving: boolean;
  hasOpenPopover: boolean;
};

export type ResolveDesignerShortcutResult = {
  action: DesignerShortcutAction | null;
  preventDefault: boolean;
};

const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'submit',
  'reset',
  'checkbox',
  'radio',
  'color',
  'file',
  'range',
  'image',
  'hidden',
]);

const TEXT_EDITABLE_ROLE_SELECTOR = '[role="textbox"], [role="searchbox"], [role="combobox"]';

const ARROW_CONSUMING_ROLE_SELECTOR = [
  '[role="radiogroup"]',
  '[role="listbox"]',
  '[role="option"]',
  '[role="menu"]',
  '[role="menuitem"]',
  '[role="tablist"]',
  '[role="tab"]',
  '[role="slider"]',
  '[role="spinbutton"]',
].join(', ');

const DELETE_CONSUMING_ROLE_SELECTOR =
  '[role="listbox"], [role="option"], [role="menu"], [role="menuitem"]';

export const getEventOriginTarget = (event: Event): EventTarget | null => {
  if (typeof event.composedPath === 'function') {
    const first = event.composedPath()[0];
    if (first !== undefined) {
      return first;
    }
  }
  return event.target;
};

export const isTextEditableElement = (target: EventTarget | null): boolean => {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'TEXTAREA') return true;
  if (target instanceof HTMLInputElement) {
    return !NON_TEXT_INPUT_TYPES.has(target.type.toLowerCase());
  }
  if (target.closest(TEXT_EDITABLE_ROLE_SELECTOR) !== null) return true;
  return false;
};

export const consumesArrowKeys = (target: EventTarget | null): boolean => {
  if (isTextEditableElement(target)) return true;
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === 'SELECT') return true;
  if (target instanceof HTMLInputElement) {
    const inputType = target.type.toLowerCase();
    if (inputType === 'radio' || inputType === 'range') return true;
  }
  return target.closest(ARROW_CONSUMING_ROLE_SELECTOR) !== null;
};

export const consumesDeleteKey = (target: EventTarget | null): boolean => {
  if (isTextEditableElement(target)) return true;
  if (!(target instanceof HTMLElement)) return false;
  if (target.tagName === 'SELECT') return true;
  return target.closest(DELETE_CONSUMING_ROLE_SELECTOR) !== null;
};

const INTERACTIVE_POPOVER_OPEN_SELECTOR = ':popover-open:not([aria-live]):not([role="tooltip"])';

const FALLBACK_OPEN_POPOVER_SELECTOR = [
  '[role="listbox"]',
  '.rb-combobox-popup',
  '[role="menu"]:not([popover]):not([hidden])',
  '.rb-popover-panel:not([popover]):not([hidden])',
].join(', ');

export const hasOpenPopoverInRoot = (root: Document | ShadowRoot | null): boolean => {
  if (!root) return false;
  try {
    if (root.querySelector(INTERACTIVE_POPOVER_OPEN_SELECTOR) !== null) {
      return true;
    }
  } catch {
    // :popover-open 非対応環境ではフォールバックセレクタへ進む
  }
  return root.querySelector(FALLBACK_OPEN_POPOVER_SELECTOR) !== null;
};

const resolveAlphaKey = (event: KeyboardEvent): string | null => {
  if (/^[a-zA-Z]$/.test(event.key)) {
    return event.key.toLowerCase();
  }
  const codeMatch = /^Key([A-Z])$/.exec(event.code);
  if (codeMatch?.[1]) {
    return codeMatch[1].toLowerCase();
  }
  return null;
};

export const resolveDesignerShortcut = (
  event: KeyboardEvent,
  ctx: ResolveDesignerShortcutContext
): ResolveDesignerShortcutResult => {
  if (event.defaultPrevented || ctx.isDragging || ctx.saving || event.isComposing) {
    return { action: null, preventDefault: false };
  }

  const origin = getEventOriginTarget(event);
  if (isTextEditableElement(origin)) {
    return { action: null, preventDefault: false };
  }

  const mod = (event.ctrlKey || event.metaKey) && !event.altKey;
  if (mod) {
    const alpha = resolveAlphaKey(event);
    if (alpha === 'z') {
      return {
        action: event.shiftKey ? { type: 'redo' } : { type: 'undo' },
        preventDefault: true,
      };
    }
    if (alpha === 'y' && !event.shiftKey) {
      return { action: { type: 'redo' }, preventDefault: true };
    }
    if (alpha === 'd' && !event.shiftKey) {
      if (ctx.selectedCount > 0 && !ctx.readOnly) {
        return { action: { type: 'duplicate' }, preventDefault: true };
      }
      // エディタ上で未選択時に Ctrl+D を押してもブラウザのブックマーク追加が開かないようにする
      return { action: null, preventDefault: true };
    }
    return { action: null, preventDefault: false };
  }

  if (event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey) {
    return { action: null, preventDefault: false };
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    if (
      !ctx.hasOpenPopover &&
      !consumesDeleteKey(origin) &&
      ctx.selectedCount > 0 &&
      !ctx.readOnly
    ) {
      return { action: { type: 'delete' }, preventDefault: true };
    }
    return { action: null, preventDefault: false };
  }

  if (event.key === 'Escape') {
    if (ctx.hasOpenPopover) {
      return { action: null, preventDefault: false };
    }
    return { action: { type: 'escape' }, preventDefault: true };
  }

  if (
    event.key === 'ArrowUp' ||
    event.key === 'ArrowDown' ||
    event.key === 'ArrowLeft' ||
    event.key === 'ArrowRight'
  ) {
    if (
      !ctx.hasOpenPopover &&
      !consumesArrowKeys(origin) &&
      ctx.selectedCount > 0 &&
      !ctx.readOnly
    ) {
      const step = event.shiftKey ? 5 : 0.5;
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      return { action: { type: 'nudge', dx, dy }, preventDefault: true };
    }
    return { action: null, preventDefault: false };
  }

  return { action: null, preventDefault: false };
};
