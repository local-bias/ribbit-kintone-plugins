import { store } from '@repo/jotai';
import { atom } from 'jotai';
import type { SignatureStroke } from '@/lib/signature-stroke';
import type { ImageFormat, SaveMode, TargetEvent } from '@/schema/image';

export type SessionContext = {
  appId: string;
  recordId: string | null;
  mode: TargetEvent;
  isMobile: boolean;
  generation: number;
};

export type PadDrawState = {
  strokes: SignatureStroke[];
  redoStack: SignatureStroke[];
  isRedrawing: boolean;
};

export type PendingSignature = {
  conditionId: string;
  targetFileFieldCode: string;
  saveMode: SaveMode;
  blob: Blob;
  fileName: string;
  previewUrl: string;
  actualFormat: ImageFormat;
  requestedFormat: ImageFormat;
  fellBack: boolean;
  width: number;
  height: number;
  byteSize: number;
};

export type SavedSignature = {
  previewUrl: string;
  fileName: string;
  actualFormat?: ImageFormat;
  byteSize?: number;
  source: 'just-saved' | 'existing';
};

export const INITIAL_PAD_DRAW_STATE: PadDrawState = {
  strokes: [],
  redoStack: [],
  isRedrawing: false,
};

export const sessionContextAtom = atom<SessionContext | null>(null);
export const padStatesAtom = atom<Record<string, PadDrawState>>({});
export const pendingSignaturesAtom = atom<Record<string, PendingSignature>>({});
export const savedSignaturesAtom = atom<Record<string, SavedSignature>>({});
export const loadingExistingAtom = atom<Record<string, boolean>>({});

const DEFERRED_ERROR_STORAGE_KEY = 'ribbit_kintone_signature_deferred_error';
const DEFERRED_ERROR_TTL_MS = 60_000;

// ─── 純粋な描画履歴トランジション ─────────────────────

export const applyStrokeComplete = (
  state: PadDrawState,
  stroke: SignatureStroke
): PadDrawState => ({
  ...state,
  strokes: [...state.strokes, stroke],
  redoStack: [],
});

export const applyUndo = (state: PadDrawState): PadDrawState => {
  const last = state.strokes[state.strokes.length - 1];
  if (!last) {
    return state;
  }
  return {
    ...state,
    strokes: state.strokes.slice(0, -1),
    redoStack: [...state.redoStack, last],
  };
};

export const applyRedo = (state: PadDrawState): PadDrawState => {
  const restored = state.redoStack[state.redoStack.length - 1];
  if (!restored) {
    return state;
  }
  return {
    ...state,
    strokes: [...state.strokes, restored],
    redoStack: state.redoStack.slice(0, -1),
  };
};

export const applyClear = (state: PadDrawState): PadDrawState => ({
  ...state,
  strokes: [],
  redoStack: [],
});

// ─── ストア操作ヘルパー ──────────────────────────────

const safeRevokeUrl = (url: string | undefined): void => {
  if (!url) {
    return;
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore revoke errors
  }
};

export const getPadDrawState = (conditionId: string): PadDrawState => {
  return store.get(padStatesAtom)[conditionId] ?? INITIAL_PAD_DRAW_STATE;
};

export const updatePadDrawState = (
  conditionId: string,
  updater: (prev: PadDrawState) => PadDrawState
): void => {
  const prevMap = store.get(padStatesAtom);
  const current = prevMap[conditionId] ?? INITIAL_PAD_DRAW_STATE;
  const next = updater(current);
  if (next === current) {
    return;
  }
  store.set(padStatesAtom, {
    ...prevMap,
    [conditionId]: next,
  });
};

export const setExistingLoading = (conditionId: string, loading: boolean): void => {
  const prev = store.get(loadingExistingAtom);
  if (Boolean(prev[conditionId]) === loading) {
    return;
  }
  store.set(loadingExistingAtom, {
    ...prev,
    [conditionId]: loading,
  });
};

/**
 * 作成・編集画面で未確定の描画ストロークまたは描き直し中状態が残っているか判定する。
 */
export const hasUnconfirmedSignatures = (): boolean => {
  const padStates = store.get(padStatesAtom);
  const pending = store.get(pendingSignaturesAtom);

  for (const [conditionId, state] of Object.entries(padStates)) {
    const hasPending = Boolean(pending[conditionId]);
    if (state.isRedrawing) {
      return true;
    }
    if (!hasPending && state.strokes.length > 0) {
      return true;
    }
  }
  return false;
};

export const setPendingSignature = (conditionId: string, next: PendingSignature): void => {
  const prev = store.get(pendingSignaturesAtom);
  const existing = prev[conditionId];
  if (existing && existing.previewUrl !== next.previewUrl) {
    safeRevokeUrl(existing.previewUrl);
  }
  store.set(pendingSignaturesAtom, {
    ...prev,
    [conditionId]: next,
  });
};

export const removePendingSignature = (conditionId: string): void => {
  const prev = store.get(pendingSignaturesAtom);
  const existing = prev[conditionId];
  if (!existing) {
    return;
  }
  safeRevokeUrl(existing.previewUrl);
  const { [conditionId]: _removed, ...rest } = prev;
  store.set(pendingSignaturesAtom, rest);
};

/**
 * 詳細画面の保存済み・既存署名プレビューを設定する。
 * 非同期ロードされた既存署名（`existing`）が、直前の新規保存（`just-saved`）や
 * ユーザーの描画作業中状態を上書きしないよう保護する。
 */
export const setSavedSignature = (conditionId: string, next: SavedSignature): boolean => {
  const prev = store.get(savedSignaturesAtom);
  const existing = prev[conditionId];

  if (next.source === 'existing') {
    const padState = getPadDrawState(conditionId);
    if (existing?.source === 'just-saved' || padState.isRedrawing || padState.strokes.length > 0) {
      safeRevokeUrl(next.previewUrl);
      return false;
    }
  }

  if (existing && existing.previewUrl !== next.previewUrl) {
    safeRevokeUrl(existing.previewUrl);
  }
  store.set(savedSignaturesAtom, {
    ...prev,
    [conditionId]: next,
  });
  return true;
};

export const clearAllSessionSignatures = (): void => {
  const pending = store.get(pendingSignaturesAtom);
  for (const item of Object.values(pending)) {
    safeRevokeUrl(item.previewUrl);
  }
  const saved = store.get(savedSignaturesAtom);
  for (const item of Object.values(saved)) {
    safeRevokeUrl(item.previewUrl);
  }
  store.set(pendingSignaturesAtom, {});
  store.set(savedSignaturesAtom, {});
  store.set(padStatesAtom, {});
  store.set(loadingExistingAtom, {});
};

// ─── フルページ遷移を跨ぐエラー通知 ──────────────────

type DeferredSubmitError = {
  appId: string;
  recordId: string;
  message: string;
  timestamp: number;
};

export const saveDeferredSubmitError = (params: {
  appId: string;
  recordId: string;
  message: string;
  now?: number;
}): void => {
  if (typeof sessionStorage === 'undefined') {
    return;
  }
  try {
    const payload: DeferredSubmitError = {
      appId: params.appId,
      recordId: params.recordId,
      message: params.message,
      timestamp: params.now ?? Date.now(),
    };
    sessionStorage.setItem(DEFERRED_ERROR_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage errors
  }
};

export const consumeDeferredSubmitError = (params: {
  appId: string;
  recordId: string;
  now?: number;
}): string | null => {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }
  try {
    const raw = sessionStorage.getItem(DEFERRED_ERROR_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<DeferredSubmitError>;
    const currentNow = params.now ?? Date.now();
    const isExpired =
      typeof parsed.timestamp !== 'number' || currentNow - parsed.timestamp > DEFERRED_ERROR_TTL_MS;

    if (isExpired) {
      sessionStorage.removeItem(DEFERRED_ERROR_STORAGE_KEY);
      return null;
    }

    if (
      parsed.appId === params.appId &&
      parsed.recordId === params.recordId &&
      typeof parsed.message === 'string' &&
      parsed.message.length > 0
    ) {
      sessionStorage.removeItem(DEFERRED_ERROR_STORAGE_KEY);
      return parsed.message;
    }

    return null;
  } catch {
    try {
      sessionStorage.removeItem(DEFERRED_ERROR_STORAGE_KEY);
    } catch {
      // ignore
    }
    return null;
  }
};
