import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SignatureStroke } from '@/lib/signature-stroke';
import {
  applyClear,
  applyRedo,
  applyStrokeComplete,
  applyUndo,
  clearAllSessionSignatures,
  consumeDeferredSubmitError,
  hasUnconfirmedSignatures,
  INITIAL_PAD_DRAW_STATE,
  saveDeferredSubmitError,
  setPendingSignature,
  setSavedSignature,
  updatePadDrawState,
} from './state';

const sampleStroke = (color = '#111827'): SignatureStroke => ({
  points: [
    { nx: 0.1, ny: 0.2 },
    { nx: 0.5, ny: 0.6 },
  ],
  color,
  width: 3,
});

describe('desktop state transitions and guards', () => {
  const revokeSpy = vi.fn();
  const storageMap = new Map<string, string>();

  beforeEach(() => {
    clearAllSessionSignatures();
    revokeSpy.mockReset();
    storageMap.clear();
    vi.stubGlobal('URL', {
      ...URL,
      revokeObjectURL: revokeSpy,
    });
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => storageMap.set(key, value),
      removeItem: (key: string) => storageMap.delete(key),
    });
  });

  afterEach(() => {
    clearAllSessionSignatures();
    vi.unstubAllGlobals();
  });

  it('Undo / Redo / Clear と新規ストローク追加を純粋に遷移できる', () => {
    const s1 = sampleStroke('#111827');
    const s2 = sampleStroke('#dc2626');
    const s3 = sampleStroke('#1d4ed8');

    let state = applyStrokeComplete(INITIAL_PAD_DRAW_STATE, s1);
    state = applyStrokeComplete(state, s2);
    expect(state.strokes).toEqual([s1, s2]);
    expect(state.redoStack).toEqual([]);

    state = applyUndo(state);
    expect(state.strokes).toEqual([s1]);
    expect(state.redoStack).toEqual([s2]);

    state = applyRedo(state);
    expect(state.strokes).toEqual([s1, s2]);
    expect(state.redoStack).toEqual([]);

    state = applyUndo(state);
    state = applyStrokeComplete(state, s3);
    expect(state.strokes).toEqual([s1, s3]);
    expect(state.redoStack).toEqual([]);

    state = applyClear(state);
    expect(state.strokes).toEqual([]);
    expect(state.redoStack).toEqual([]);
  });

  it('未確定ストロークや描き直し中を hasUnconfirmedSignatures で検知できる', () => {
    expect(hasUnconfirmedSignatures()).toBe(false);

    updatePadDrawState('cond-1', (prev) => applyStrokeComplete(prev, sampleStroke()));
    expect(hasUnconfirmedSignatures()).toBe(true);

    // 確定済みに移行し描画状態を初期化すると未確定なしになる
    setPendingSignature('cond-1', {
      conditionId: 'cond-1',
      targetFileFieldCode: 'sign_file',
      saveMode: 'append',
      blob: new Blob(['img'], { type: 'image/png' }),
      fileName: 'signature.png',
      previewUrl: 'blob:confirmed-1',
      actualFormat: 'png',
      requestedFormat: 'png',
      fellBack: false,
      width: 400,
      height: 200,
      byteSize: 3,
    });
    updatePadDrawState('cond-1', () => INITIAL_PAD_DRAW_STATE);
    expect(hasUnconfirmedSignatures()).toBe(false);

    // 描き直しを開始すると未確定状態として検知される
    updatePadDrawState('cond-1', (prev) => ({ ...prev, isRedrawing: true }));
    expect(hasUnconfirmedSignatures()).toBe(true);
  });

  it('just-saved 存在時や描画中に遅れて届いた existing 署名は上書きせず URL を解放する', () => {
    expect(
      setSavedSignature('cond-1', {
        previewUrl: 'blob:just-saved',
        fileName: 'new.webp',
        source: 'just-saved',
      })
    ).toBe(true);

    expect(
      setSavedSignature('cond-1', {
        previewUrl: 'blob:stale-existing',
        fileName: 'old.png',
        source: 'existing',
      })
    ).toBe(false);
    expect(revokeSpy).toHaveBeenCalledWith('blob:stale-existing');

    // 別条件で描画中の場合も existing による割り込みをブロックする
    updatePadDrawState('cond-2', (prev) => applyStrokeComplete(prev, sampleStroke()));
    expect(
      setSavedSignature('cond-2', {
        previewUrl: 'blob:late-existing',
        fileName: 'old2.png',
        source: 'existing',
      })
    ).toBe(false);
    expect(revokeSpy).toHaveBeenCalledWith('blob:late-existing');
  });

  it('遷移先への遅延エラー通知を同一レコードで1回だけ消費し、期限切れは無視する', () => {
    saveDeferredSubmitError({
      appId: '10',
      recordId: '20',
      message: '保存に失敗しました',
      now: 1000,
    });

    // 別レコードでは消費しない
    expect(consumeDeferredSubmitError({ appId: '10', recordId: '99', now: 2000 })).toBeNull();
    // 同一レコードで1回だけ取得できる
    expect(consumeDeferredSubmitError({ appId: '10', recordId: '20', now: 2000 })).toBe(
      '保存に失敗しました'
    );
    expect(consumeDeferredSubmitError({ appId: '10', recordId: '20', now: 2500 })).toBeNull();

    // TTL（60秒）超過後は破棄される
    saveDeferredSubmitError({
      appId: '10',
      recordId: '21',
      message: '古いエラー',
      now: 1000,
    });
    expect(consumeDeferredSubmitError({ appId: '10', recordId: '21', now: 70_000 })).toBeNull();
  });
});
