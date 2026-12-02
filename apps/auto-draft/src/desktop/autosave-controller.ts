import type { DraftStore, SaveDraftResult } from '@/lib/draft-store';
import {
  computeChangedFieldCodes,
  computeFieldsHash,
  extractDraftFields,
  extractTitlePreview,
  type RawKintoneRecord,
} from '@/lib/record-serializer';
import {
  DRAFT_ENVELOPE_VERSION,
  type DraftEnvelope,
  type DraftFieldEntry,
  type DraftMode,
} from '@/schema/draft-envelope';
import type { PluginCondition } from '@/schema/plugin-config';

export const DEBOUNCE_DELAY_MS = 2000;
const DAY_MS = 24 * 60 * 60 * 1000;

export type AutosaveStatus =
  | { state: 'idle' }
  | { state: 'paused' }
  | { state: 'saving' }
  | { state: 'saved'; savedAt: number; changedCount: number }
  | { state: 'quota-exceeded' }
  | { state: 'error' };

export type AutosaveControllerOptions = {
  draftStore: DraftStore;
  condition: PluginCondition;
  key: string;
  appId: string;
  guestSpaceId: string;
  userCode: string;
  mode: DraftMode;
  targetKey: string;
  recordId: string | null;
  baseRevision: string | null;
  initialRecord: RawKintoneRecord;
  /** 既存下書きの復元確認待ちで自動保存を一時停止して開始するか */
  startPaused?: boolean;
  getCurrentRecord: () => RawKintoneRecord | null;
  onStatusChange?: (status: AutosaveStatus) => void;
  onSaved?: (
    envelope: DraftEnvelope,
    result: Extract<SaveDraftResult, { status: 'saved' }>
  ) => void;
  /** 値が初期状態に戻ったことで既存下書きを自動削除した際の通知 */
  onDraftCleared?: () => void;
  now?: () => number;
  debounceDelayMs?: number;
  eventTargetDocument?: Pick<
    Document,
    'addEventListener' | 'removeEventListener' | 'visibilityState'
  >;
  eventTargetWindow?: Pick<Window, 'addEventListener' | 'removeEventListener'>;
};

export interface AutosaveController {
  start(): void;
  stop(): void;
  pause(): void;
  resume(options?: { resetBaselineFromCurrent?: boolean; lastSavedHash?: string | null }): void;
  saveNow(options?: { force?: boolean }): Promise<SaveDraftResult | null>;
  /** 進行中の保存処理がすべて完了するまで待機する（送信成功時の remove 競合防止用） */
  waitForIdle(): Promise<void>;
  isPaused(): boolean;
}

export const createAutosaveController = (
  options: AutosaveControllerOptions
): AutosaveController => {
  const {
    draftStore,
    condition,
    key,
    appId,
    guestSpaceId,
    userCode,
    mode,
    targetKey,
    recordId,
    baseRevision,
    initialRecord,
    getCurrentRecord,
    onStatusChange,
    onSaved,
    onDraftCleared,
    now = () => Date.now(),
    debounceDelayMs = DEBOUNCE_DELAY_MS,
    eventTargetDocument = typeof document !== 'undefined' ? document : undefined,
    eventTargetWindow = typeof window !== 'undefined' ? window : undefined,
  } = options;

  let baselineFields: Record<string, DraftFieldEntry> = extractDraftFields(
    initialRecord,
    condition
  ).fields;
  let baselineHash = computeFieldsHash(baselineFields);
  let lastSavedHash: string | null = null;

  let running = false;
  let paused = Boolean(options.startPaused);
  let inFlight: Promise<SaveDraftResult | null> | null = null;
  let intervalId: ReturnType<typeof setInterval> | null = null;
  let debounceTimerId: ReturnType<typeof setTimeout> | null = null;

  const notify = (status: AutosaveStatus) => {
    onStatusChange?.(status);
  };

  const clearDebounceTimer = () => {
    if (debounceTimerId !== null) {
      clearTimeout(debounceTimerId);
      debounceTimerId = null;
    }
  };

  const executeSave = async (force: boolean): Promise<SaveDraftResult | null> => {
    if (!running || (paused && !force)) {
      return null;
    }

    const currentRecord = getCurrentRecord();
    if (!currentRecord) {
      return null;
    }

    const { fields } = extractDraftFields(currentRecord, condition);
    // 対象フィールドが 0 件（include モード未選択や全項目編集不可等）なら空の下書きは作らない
    if (Object.keys(fields).length === 0) {
      return null;
    }

    const snapshotHash = computeFieldsHash(fields);

    // 初期状態と完全一致（何も編集していない、または初期状態に戻した）場合
    if (!force && snapshotHash === baselineHash) {
      if (lastSavedHash !== null) {
        await draftStore.remove(key);
        if (!running) {
          return null;
        }
        lastSavedHash = null;
        notify({ state: 'idle' });
        onDraftCleared?.();
      }
      return null;
    }

    // 前回保存した内容と完全一致なら再書き込みをスキップ
    if (!force && snapshotHash === lastSavedHash) {
      return null;
    }

    const changedFieldCodes = computeChangedFieldCodes(baselineFields, fields);
    const savedAt = now();
    const envelope: DraftEnvelope = {
      version: DRAFT_ENVELOPE_VERSION,
      key,
      appId,
      guestSpaceId,
      userCode,
      mode,
      targetKey,
      recordId,
      baseRevision,
      savedAt,
      snapshotHash,
      titlePreview: extractTitlePreview(fields),
      changedFieldCodes,
      fields,
    };

    notify({ state: 'saving' });

    const result = await draftStore.save({
      envelope,
      maxDraftsPerApp: condition.maxDraftsPerApp,
      ttlMs: condition.retentionDays * DAY_MS,
      now: savedAt,
    });

    if (!running) {
      return result;
    }

    if (result.status === 'saved') {
      lastSavedHash = snapshotHash;
      notify({ state: 'saved', savedAt, changedCount: changedFieldCodes.length });
      onSaved?.(envelope, result);
    } else if (result.status === 'quota-exceeded' || result.status === 'disabled') {
      notify({ state: 'quota-exceeded' });
    } else {
      notify({ state: 'error' });
    }

    return result;
  };

  const saveNow: AutosaveController['saveNow'] = async (saveOptions) => {
    const force = Boolean(saveOptions?.force);
    clearDebounceTimer();

    // 複数トリガーが同時に発火しても必ず 1 件ずつ直列に実行する
    while (inFlight) {
      await inFlight;
    }

    if (!running) {
      return null;
    }

    const task = executeSave(force);
    inFlight = task;
    try {
      return await task;
    } finally {
      if (inFlight === task) {
        inFlight = null;
      }
    }
  };

  const waitForIdle: AutosaveController['waitForIdle'] = async () => {
    while (inFlight) {
      await inFlight;
    }
  };

  const handleUserInput = () => {
    if (!running || paused || !condition.enableDebounceSave) {
      return;
    }
    clearDebounceTimer();
    debounceTimerId = setTimeout(() => {
      debounceTimerId = null;
      void saveNow();
    }, debounceDelayMs);
  };

  const handleVisibilityChange = () => {
    if (!running || paused || !condition.enableVisibilitySave) {
      return;
    }
    if (eventTargetDocument?.visibilityState === 'hidden') {
      void saveNow();
    }
  };

  const handlePageHide = () => {
    if (!running || paused || !condition.enableVisibilitySave) {
      return;
    }
    void saveNow();
  };

  const start = () => {
    if (running) {
      return;
    }
    running = true;
    notify(paused ? { state: 'paused' } : { state: 'idle' });

    const intervalMs = condition.autoSaveIntervalSeconds * 1000;
    intervalId = setInterval(() => {
      if (!paused) {
        void saveNow();
      }
    }, intervalMs);

    if (condition.enableDebounceSave && eventTargetDocument) {
      eventTargetDocument.addEventListener('input', handleUserInput, true);
      eventTargetDocument.addEventListener('change', handleUserInput, true);
    }

    if (condition.enableVisibilitySave) {
      eventTargetDocument?.addEventListener('visibilitychange', handleVisibilityChange);
      eventTargetWindow?.addEventListener('pagehide', handlePageHide);
    }
  };

  const stop = () => {
    if (!running) {
      return;
    }
    running = false;

    if (intervalId !== null) {
      clearInterval(intervalId);
      intervalId = null;
    }
    clearDebounceTimer();

    if (eventTargetDocument) {
      eventTargetDocument.removeEventListener('input', handleUserInput, true);
      eventTargetDocument.removeEventListener('change', handleUserInput, true);
      eventTargetDocument.removeEventListener('visibilitychange', handleVisibilityChange);
    }
    eventTargetWindow?.removeEventListener('pagehide', handlePageHide);
  };

  const pause = () => {
    paused = true;
    clearDebounceTimer();
    if (running) {
      notify({ state: 'paused' });
    }
  };

  const resume: AutosaveController['resume'] = (resumeOptions) => {
    if (resumeOptions?.resetBaselineFromCurrent) {
      const currentRecord = getCurrentRecord();
      if (currentRecord) {
        baselineFields = extractDraftFields(currentRecord, condition).fields;
        baselineHash = computeFieldsHash(baselineFields);
      }
      lastSavedHash = null;
    }
    if (resumeOptions?.lastSavedHash !== undefined) {
      lastSavedHash = resumeOptions.lastSavedHash;
    }
    paused = false;
    if (running) {
      notify({ state: 'idle' });
    }
  };

  return {
    start,
    stop,
    pause,
    resume,
    saveNow,
    waitForIdle,
    isPaused: () => paused,
  };
};
