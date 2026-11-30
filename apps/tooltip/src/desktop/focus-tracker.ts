import { type Atom, atom, createStore } from '@repo/jotai';

export const TOOLTIP_FIELD_ATTR = 'data-ribbit-tooltip-field-id';

export const focusStore = createStore();
const openFieldIdAtom = atom<string | null>(null);
const fieldOpenAtomCache = new Map<string, Atom<boolean>>();
const watchedFieldIds = new Set<string>();
let listenersAttached = false;

/**
 * 指定フィールドIDのツールチップ開状態のみを購読する派生 atom を返します。
 */
export function getFieldOpenAtom(fieldId: string): Atom<boolean> {
  let derived = fieldOpenAtomCache.get(fieldId);
  if (!derived) {
    derived = atom((get) => get(openFieldIdAtom) === fieldId);
    fieldOpenAtomCache.set(fieldId, derived);
  }
  return derived;
}

/**
 * アイコンクリック・Escキー・外側クリック等による明示的な開閉をストアへ反映します。
 */
export function setFocusTooltipOpen(fieldId: string, nextOpen: boolean) {
  if (nextOpen) {
    focusStore.set(openFieldIdAtom, fieldId);
    return;
  }
  if (focusStore.get(openFieldIdAtom) === fieldId) {
    focusStore.set(openFieldIdAtom, null);
  }
}

function escapeAttrValue(value: string): string {
  return value.replace(/["\\]/g, '\\$&');
}

function findMatchingFieldInput(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) {
    return null;
  }
  for (const fieldId of watchedFieldIds) {
    if (target.closest(`.value-${CSS.escape(fieldId)}`)) {
      return fieldId;
    }
  }
  return null;
}

function findMatchingTooltipArea(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) {
    return null;
  }
  for (const fieldId of watchedFieldIds) {
    if (target.closest(`[${TOOLTIP_FIELD_ATTR}="${escapeAttrValue(fieldId)}"]`)) {
      return fieldId;
    }
  }
  return null;
}

function handleFocusIn(event: FocusEvent) {
  const inputFieldId = findMatchingFieldInput(event.target);
  if (inputFieldId) {
    focusStore.set(openFieldIdAtom, inputFieldId);
    return;
  }
  // トリガーまたはポップオーバー内部へのフォーカス移動時は現在の開閉状態を維持する
  if (findMatchingTooltipArea(event.target)) {
    return;
  }
  focusStore.set(openFieldIdAtom, null);
}

function handleFocusOut(event: FocusEvent) {
  const nextFieldId =
    findMatchingFieldInput(event.relatedTarget) ?? findMatchingTooltipArea(event.relatedTarget);
  if (!nextFieldId) {
    focusStore.set(openFieldIdAtom, null);
  }
}

function ensureListenersAttached() {
  if (listenersAttached || typeof document === 'undefined') {
    return;
  }
  document.addEventListener('focusin', handleFocusIn, true);
  document.addEventListener('focusout', handleFocusOut, true);
  listenersAttached = true;
}

/**
 * 画面遷移時に監視対象をリセットします。
 */
export function resetWatchedFocusFields() {
  watchedFieldIds.clear();
  focusStore.set(openFieldIdAtom, null);
}

/**
 * 指定フィールドIDを入力欄フォーカスの監視対象に追加します。
 */
export function registerWatchedFocusField(fieldId: string) {
  watchedFieldIds.add(fieldId);
  ensureListenersAttached();
}
