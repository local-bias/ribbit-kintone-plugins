import { describe, expect, it } from 'vitest';
import {
  canRedoHistory,
  canUndoHistory,
  createEditorHistory,
  pushEditorHistory,
  redoEditorHistory,
  replaceEditorPresent,
  undoEditorHistory,
} from './history';

describe('editor history', () => {
  it('push / undo / redo / replace が正しく遷移する', () => {
    let h = createEditorHistory('v0');
    expect(canUndoHistory(h)).toBe(false);
    expect(canRedoHistory(h)).toBe(false);

    h = pushEditorHistory(h, 'v1');
    h = pushEditorHistory(h, 'v2');
    expect(h.present).toBe('v2');
    expect(canUndoHistory(h)).toBe(true);

    h = undoEditorHistory(h);
    expect(h.present).toBe('v1');
    expect(canRedoHistory(h)).toBe(true);

    h = redoEditorHistory(h);
    expect(h.present).toBe('v2');

    // replace は履歴を積まない
    h = replaceEditorPresent(h, 'v2-live');
    expect(h.present).toBe('v2-live');
    expect(h.past).toEqual(['v0', 'v1']);

    // undo 後に新規 push すると future がクリアされる
    h = undoEditorHistory(h);
    h = pushEditorHistory(h, 'v3');
    expect(canRedoHistory(h)).toBe(false);
    expect(h.present).toBe('v3');
  });

  it('最大履歴件数を超えると古い履歴からトリミングされる', () => {
    let h = createEditorHistory(0);
    for (let i = 1; i <= 5; i += 1) {
      h = pushEditorHistory(h, i, 3);
    }
    expect(h.past).toEqual([2, 3, 4]);
    expect(h.present).toBe(5);
  });
});
