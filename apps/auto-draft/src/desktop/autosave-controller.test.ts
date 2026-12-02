import type { IdbStore, PersistenceGuard } from '@repo/idb-cache';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDraftKey, createDraftStore } from '@/lib/draft-store';
import type { RawKintoneRecord } from '@/lib/record-serializer';
import { getNewCondition } from '@/schema/plugin-config';
import { type AutosaveStatus, createAutosaveController } from './autosave-controller';

const createInMemoryIdbStore = (): IdbStore => {
  const map = new Map<string, unknown>();
  return {
    get: async (key) => map.get(key),
    put: async (key, value) => {
      map.set(key, value);
    },
    delete: async (key) => {
      map.delete(key);
    },
    getAllKeys: async () => Array.from(map.keys()),
    scheduleIdleCleanup: () => undefined,
  };
};

class FakeEventTarget {
  private listeners = new Map<string, Set<EventListenerOrEventListenerObject>>();
  visibilityState: DocumentVisibilityState = 'visible';

  addEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)?.add(listener);
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject) {
    this.listeners.get(type)?.delete(listener);
  }

  dispatch(type: string) {
    for (const listener of this.listeners.get(type) ?? []) {
      if (typeof listener === 'function') {
        listener(new Event(type));
      } else {
        listener.handleEvent(new Event(type));
      }
    }
  }

  listenerCount(type: string): number {
    return this.listeners.get(type)?.size ?? 0;
  }
}

const createInMemoryGuard = (): PersistenceGuard => {
  let available = true;
  return {
    isAvailable: () => available,
    disable: () => {
      available = false;
    },
  };
};

const createTestDraftStore = () =>
  createDraftStore({
    idbStore: createInMemoryIdbStore(),
    persistenceGuard: createInMemoryGuard(),
  });

describe('autosave-controller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('未変更状態では定期タイマーが走っても空の下書きを保存しない', async () => {
    const draftStore = createTestDraftStore();
    const record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '初期値' },
    };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'create',
      targetKey: 'new',
    });

    const condition = { ...getNewCondition(), autoSaveIntervalSeconds: 5 };
    const controller = createAutosaveController({
      draftStore,
      condition,
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'create',
      targetKey: 'new',
      recordId: null,
      baseRevision: null,
      initialRecord: record,
      getCurrentRecord: () => record,
      eventTargetDocument: new FakeEventTarget(),
      eventTargetWindow: new FakeEventTarget(),
    });

    controller.start();
    await vi.advanceTimersByTimeAsync(10_000);
    controller.stop();

    const loaded = await draftStore.load({ key, ttlMs: 86_400_000 });
    expect(loaded).toBeNull();
  });

  it('変更後にデバウンス・定期保存・タブ非表示で保存し、未変更時は重複保存しない', async () => {
    const draftStore = createTestDraftStore();
    const saveSpy = vi.spyOn(draftStore, 'save');
    let record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '初期値' },
    };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '10',
    });
    const fakeDoc = new FakeEventTarget();
    const fakeWin = new FakeEventTarget();
    const statuses: AutosaveStatus[] = [];

    const controller = createAutosaveController({
      draftStore,
      condition: { ...getNewCondition(), autoSaveIntervalSeconds: 10 },
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '10',
      recordId: '10',
      baseRevision: '2',
      initialRecord: record,
      getCurrentRecord: () => record,
      onStatusChange: (status) => statuses.push(status),
      debounceDelayMs: 1000,
      eventTargetDocument: fakeDoc,
      eventTargetWindow: fakeWin,
    });

    controller.start();

    // 入力変更 + デバウンス発火
    record = { title: { type: 'SINGLE_LINE_TEXT', value: '編集1' } };
    fakeDoc.dispatch('input');
    await vi.advanceTimersByTimeAsync(1000);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    // 変更なしで定期タイマーが発火しても再書き込みしない
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    // さらに変更してタブ非表示 -> 即座に保存
    record = { title: { type: 'SINGLE_LINE_TEXT', value: '編集2' } };
    fakeDoc.visibilityState = 'hidden';
    fakeDoc.dispatch('visibilitychange');
    await vi.advanceTimersByTimeAsync(10);
    expect(saveSpy).toHaveBeenCalledTimes(2);

    const saved = await draftStore.load({ key, ttlMs: 86_400_000 });
    expect(saved?.fields.title?.value).toBe('編集2');
    expect(saved?.baseRevision).toBe('2');
    expect(statuses.some((s) => s.state === 'saved')).toBe(true);

    controller.stop();
    expect(fakeDoc.listenerCount('input')).toBe(0);
    expect(fakeDoc.listenerCount('visibilitychange')).toBe(0);
    expect(fakeWin.listenerCount('pagehide')).toBe(0);
  });

  it('startPaused=true の間は自動保存が保留され、resume() 後に有効化される', async () => {
    const draftStore = createTestDraftStore();
    const saveSpy = vi.spyOn(draftStore, 'save');
    let record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '初期値' },
    };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '99',
    });
    const fakeDoc = new FakeEventTarget();

    const controller = createAutosaveController({
      draftStore,
      condition: { ...getNewCondition(), autoSaveIntervalSeconds: 5 },
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '99',
      recordId: '99',
      baseRevision: '1',
      initialRecord: record,
      startPaused: true,
      getCurrentRecord: () => record,
      debounceDelayMs: 500,
      eventTargetDocument: fakeDoc,
      eventTargetWindow: new FakeEventTarget(),
    });

    controller.start();
    expect(controller.isPaused()).toBe(true);

    record = { title: { type: 'SINGLE_LINE_TEXT', value: '一時停止中の編集' } };
    fakeDoc.dispatch('input');
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saveSpy).toHaveBeenCalledTimes(0);

    controller.resume();
    expect(controller.isPaused()).toBe(false);

    await vi.advanceTimersByTimeAsync(5000);
    expect(saveSpy).toHaveBeenCalledTimes(1);

    controller.stop();
  });

  it('保存対象フィールドが0件の場合は強制保存でも空下書きを保存しない', async () => {
    const draftStore = createTestDraftStore();
    const saveSpy = vi.spyOn(draftStore, 'save');
    const record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: 'テスト' },
    };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'create',
      targetKey: 'new',
    });

    const controller = createAutosaveController({
      draftStore,
      condition: { ...getNewCondition(), fieldScopeMode: 'include', targetFieldCodes: [] },
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'create',
      targetKey: 'new',
      recordId: null,
      baseRevision: null,
      initialRecord: record,
      getCurrentRecord: () => record,
      eventTargetDocument: new FakeEventTarget(),
      eventTargetWindow: new FakeEventTarget(),
    });

    controller.start();
    const result = await controller.saveNow({ force: true });
    controller.stop();

    expect(result).toBeNull();
    expect(saveSpy).not.toHaveBeenCalled();
  });

  it('編集後に初期値へ戻した場合は下書きを自動削除し、復元直後の lastSavedHash 引き継ぎで不要な再保存を抑止する', async () => {
    const draftStore = createTestDraftStore();
    const saveSpy = vi.spyOn(draftStore, 'save');
    const removeSpy = vi.spyOn(draftStore, 'remove');
    const onDraftCleared = vi.fn();

    let record: RawKintoneRecord = {
      title: { type: 'SINGLE_LINE_TEXT', value: '初期値' },
    };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '20',
    });

    const controller = createAutosaveController({
      draftStore,
      condition: { ...getNewCondition(), autoSaveIntervalSeconds: 5 },
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '20',
      recordId: '20',
      baseRevision: '1',
      initialRecord: record,
      getCurrentRecord: () => record,
      onDraftCleared,
      eventTargetDocument: new FakeEventTarget(),
      eventTargetWindow: new FakeEventTarget(),
    });

    controller.start();
    // 編集して保存
    record = { title: { type: 'SINGLE_LINE_TEXT', value: '変更後' } };
    await controller.saveNow();
    expect(saveSpy).toHaveBeenCalledTimes(1);

    const saved = await draftStore.load({ key, ttlMs: 86_400_000 });
    expect(saved).not.toBeNull();

    // 初期値へ戻して保存チェック -> 自動削除される
    record = { title: { type: 'SINGLE_LINE_TEXT', value: '初期値' } };
    await controller.saveNow();
    expect(removeSpy).toHaveBeenCalledWith(key);
    expect(onDraftCleared).toHaveBeenCalledTimes(1);

    // 復元直後を模擬: lastSavedHash を引き継いで再開すれば同一内容の再保存が走らない
    record = { title: { type: 'SINGLE_LINE_TEXT', value: '変更後' } };
    controller.resume({ lastSavedHash: saved?.snapshotHash ?? null });
    await controller.saveNow();
    expect(saveSpy).toHaveBeenCalledTimes(1);

    controller.stop();
  });

  it('3つ以上の同時 saveNow 呼び出しが直列化され、waitForIdle が完了を待機できる', async () => {
    let activeWrites = 0;
    let maxConcurrentWrites = 0;
    const gate: { release: (() => void) | null } = { release: null };

    const slowStore: IdbStore = {
      get: async () => undefined,
      put: async () => {
        activeWrites += 1;
        maxConcurrentWrites = Math.max(maxConcurrentWrites, activeWrites);
        await new Promise<void>((resolve) => {
          if (!gate.release) {
            gate.release = resolve;
          } else {
            resolve();
          }
        });
        activeWrites -= 1;
      },
      delete: async () => undefined,
      getAllKeys: async () => [],
      scheduleIdleCleanup: () => undefined,
    };

    const draftStore = createDraftStore({
      idbStore: slowStore,
      persistenceGuard: createInMemoryGuard(),
    });

    const initial: RawKintoneRecord = { title: { type: 'SINGLE_LINE_TEXT', value: 'A' } };
    let current: RawKintoneRecord = { title: { type: 'SINGLE_LINE_TEXT', value: 'B' } };
    const key = buildDraftKey({
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '30',
    });

    const controller = createAutosaveController({
      draftStore,
      condition: getNewCondition(),
      key,
      appId: '1',
      guestSpaceId: '',
      userCode: 'alice',
      mode: 'edit',
      targetKey: '30',
      recordId: '30',
      baseRevision: '1',
      initialRecord: initial,
      getCurrentRecord: () => current,
      eventTargetDocument: new FakeEventTarget(),
      eventTargetWindow: new FakeEventTarget(),
    });

    controller.start();
    const p1 = controller.saveNow({ force: true });
    current = { title: { type: 'SINGLE_LINE_TEXT', value: 'C' } };
    const p2 = controller.saveNow({ force: true });
    const p3 = controller.saveNow({ force: true });
    const idlePromise = controller.waitForIdle();

    gate.release?.();
    await Promise.all([p1, p2, p3, idlePromise]);
    controller.stop();

    expect(maxConcurrentWrites).toBe(1);
  });
});
