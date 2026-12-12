export type EditorHistory<T> = {
  past: readonly T[];
  present: T;
  future: readonly T[];
};

const DEFAULT_MAX_HISTORY = 50;

export const createEditorHistory = <T>(initial: T): EditorHistory<T> => ({
  past: [],
  present: initial,
  future: [],
});

export const pushEditorHistory = <T>(
  history: EditorHistory<T>,
  nextPresent: T,
  maxLength = DEFAULT_MAX_HISTORY
): EditorHistory<T> => {
  if (Object.is(history.present, nextPresent)) {
    return history;
  }
  const nextPast = [...history.past, history.present];
  const trimmedPast =
    nextPast.length > maxLength ? nextPast.slice(nextPast.length - maxLength) : nextPast;
  return {
    past: trimmedPast,
    present: nextPresent,
    future: [],
  };
};

/**
 * 履歴スタックを積まずに現在値だけを更新する（ドラッグ中のライブ更新用）。
 */
export const replaceEditorPresent = <T>(
  history: EditorHistory<T>,
  nextPresent: T
): EditorHistory<T> => ({
  ...history,
  present: nextPresent,
});

export const undoEditorHistory = <T>(history: EditorHistory<T>): EditorHistory<T> => {
  if (history.past.length === 0) {
    return history;
  }
  const previous = history.past[history.past.length - 1];
  if (previous === undefined) {
    return history;
  }
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future],
  };
};

export const redoEditorHistory = <T>(history: EditorHistory<T>): EditorHistory<T> => {
  if (history.future.length === 0) {
    return history;
  }
  const next = history.future[0];
  if (next === undefined) {
    return history;
  }
  return {
    past: [...history.past, history.present],
    present: next,
    future: history.future.slice(1),
  };
};

export const canUndoHistory = <T>(history: EditorHistory<T>): boolean => history.past.length > 0;
export const canRedoHistory = <T>(history: EditorHistory<T>): boolean => history.future.length > 0;
