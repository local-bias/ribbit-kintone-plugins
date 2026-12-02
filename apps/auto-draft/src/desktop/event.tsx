import {
  getCurrentRecord,
  getFormFields,
  type kintoneAPI,
  setCurrentRecord,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { mountShadowApp, type ShadowMount } from '@repo/shadow-dom';
import { dialog, toast } from '@repo/ui/web-components';
import { defaultDraftStore } from '@/lib/draft-store';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import {
  applyDraftToRecord,
  computeRestoreDiff,
  extractDraftFields,
  extractRecordRevision,
  type RawKintoneRecord,
} from '@/lib/record-serializer';
import type { DraftEnvelope, DraftMode } from '@/schema/draft-envelope';
import type { PluginCondition } from '@/schema/plugin-config';
import { type AutosaveController, createAutosaveController } from './autosave-controller';
import EditSessionApp from './components/edit-session-app';
import { IndexBadgeApp, IndexModalApp } from './components/index-app';
import { getDesktopShadowStyleSheets } from './shadow-styles';
import {
  autosaveStatusAtom,
  currentDraftKeyAtom,
  defaultDesktopActions,
  desktopActionsAtom,
  draftListAtom,
  hasCurrentDraftAtom,
  isDiffExpandedAtom,
  isDraftListOpenAtom,
  pendingDraftAtom,
  showIndexBadgeAtom,
  showStatusBarAtom,
} from './state';
import { buildDraftTargetUrl, formatMessage, resolveCreateTargetKey } from './url-builder';

const DAY_MS = 24 * 60 * 60 * 1000;
const SET_RECORD_RETRY_MAX = 5;
const SET_RECORD_RETRY_DELAY_MS = 150;

type AppFieldMetadata = {
  fieldLabels: Map<string, string>;
  lookupFieldCodes: Set<string>;
};

const appMetadataCache = new Map<string, Promise<AppFieldMetadata>>();

let sessionGeneration = 0;
let activeController: AutosaveController | null = null;
let activeDraftKey: string | null = null;
let currentMounts: ShadowMount[] = [];

const getLoginUserCode = (): string => kintone.getLoginUser()?.code?.trim() ?? '';

const readCurrentRecordSafe = (): RawKintoneRecord | null => {
  try {
    const current = getCurrentRecord();
    return (current?.record as unknown as RawKintoneRecord) ?? null;
  } catch {
    return null;
  }
};

/**
 * 一覧画面のヘッダー要素を取得する。
 * `@konomi-app/kintone-utilities` の `getHeaderSpace` はモバイル分岐にフォールスルー不具合があるため
 * PC / モバイルで明示的に分岐する。
 */
const resolveIndexHeaderSpace = (isMobile: boolean): HTMLElement | null => {
  try {
    return isMobile
      ? kintone.mobile.app.getHeaderSpaceElement()
      : kintone.app.getHeaderMenuSpaceElement();
  } catch {
    return null;
  }
};

const loadAppFieldMetadata = (appId: string): Promise<AppFieldMetadata> => {
  const cached = appMetadataCache.get(appId);
  if (cached) {
    return cached;
  }

  const promise = getFormFields({
    app: appId,
    guestSpaceId: GUEST_SPACE_ID,
    debug: false,
  })
    .then(({ properties }) => {
      const fieldLabels = new Map<string, string>();
      const lookupFieldCodes = new Set<string>();

      for (const [code, prop] of Object.entries(properties)) {
        const field = prop as kintoneAPI.FieldProperty & {
          lookup?: unknown;
          fields?: Record<string, kintoneAPI.FieldProperty & { lookup?: unknown }>;
        };
        if (typeof field.label === 'string' && field.label.length > 0) {
          fieldLabels.set(code, field.label);
        }
        if ('lookup' in field && field.lookup) {
          lookupFieldCodes.add(code);
        }
        if (field.type === 'SUBTABLE' && field.fields) {
          for (const [subCode, subField] of Object.entries(field.fields)) {
            if (typeof subField.label === 'string' && subField.label.length > 0) {
              fieldLabels.set(subCode, subField.label);
            }
            if ('lookup' in subField && subField.lookup) {
              lookupFieldCodes.add(subCode);
            }
          }
        }
      }

      return { fieldLabels, lookupFieldCodes };
    })
    .catch(() => {
      // 一時的な通信エラー等を永続キャッシュしないよう失敗時は削除して再試行可能にする
      appMetadataCache.delete(appId);
      return {
        fieldLabels: new Map<string, string>(),
        lookupFieldCodes: new Set<string>(),
      };
    });

  appMetadataCache.set(appId, promise);
  return promise;
};

const unmountAll = (): void => {
  for (const mount of currentMounts) {
    try {
      mount.unmount();
    } catch (error) {
      console.error('[auto-draft] Failed to unmount Shadow DOM root:', error);
    }
  }
  currentMounts = [];
};

const cleanupActiveSession = (): AutosaveController | null => {
  sessionGeneration += 1;
  const previousController = activeController;
  previousController?.stop();
  activeController = null;
  activeDraftKey = null;
  unmountAll();

  store.set(pendingDraftAtom, null);
  store.set(isDiffExpandedAtom, false);
  store.set(isDraftListOpenAtom, false);
  store.set(hasCurrentDraftAtom, false);
  store.set(currentDraftKeyAtom, null);
  store.set(autosaveStatusAtom, { state: 'idle' });
  store.set(desktopActionsAtom, defaultDesktopActions);

  return previousController;
};

const mountUi = (container: HTMLElement, keySuffix: string): ShadowMount | null => {
  try {
    const mount = mountShadowApp({
      container,
      key: `${PLUGIN_ID}-${keySuffix}`,
      styleSheets: getDesktopShadowStyleSheets(),
    });
    if (!currentMounts.includes(mount)) {
      currentMounts.push(mount);
    }
    return mount;
  } catch (error) {
    console.error('[auto-draft] Failed to mount Shadow DOM UI:', error);
    return null;
  }
};

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const isHandlerBusyError = (error: unknown): boolean =>
  error instanceof Error && /handler/i.test(error.message);

/**
 * 他プラグインの非同期 show ハンドラ完了前に setCurrentRecord を呼んだ場合の
 * 一時エラーを吸収するため、ハンドラ処理中エラーのみ短い遅延でリトライする。
 */
const setCurrentRecordWithRetry = async (params: {
  record: kintoneAPI.RecordData;
  expectedGeneration: number;
  allowRetry: boolean;
}): Promise<{ ok: true } | { ok: false; error: unknown }> => {
  const maxAttempts = params.allowRetry ? SET_RECORD_RETRY_MAX : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (sessionGeneration !== params.expectedGeneration) {
      return { ok: false, error: new Error('Session changed') };
    }
    try {
      setCurrentRecord({ record: params.record });
      return { ok: true };
    } catch (error) {
      if (attempt < maxAttempts && isHandlerBusyError(error)) {
        await delay(SET_RECORD_RETRY_DELAY_MS);
        continue;
      }
      return { ok: false, error };
    }
  }

  return { ok: false, error: new Error('Failed to apply draft record') };
};

const refreshUserAppDrafts = async (params: {
  appId: string;
  guestSpaceId: string;
  userCode: string;
  ttlMs: number;
  expectedGeneration: number;
}): Promise<DraftEnvelope[]> => {
  const list = await defaultDraftStore.listForUserApp({
    appId: params.appId,
    guestSpaceId: params.guestSpaceId,
    userCode: params.userCode,
    ttlMs: params.ttlMs,
  });
  if (sessionGeneration === params.expectedGeneration) {
    store.set(draftListAtom, list);
  }
  return list;
};

const isMobileEvent = (eventType: string): boolean => eventType.startsWith('mobile.');

const createSharedListActions = (params: {
  appId: string;
  guestSpaceId: string;
  userCode: string;
  ttlMs: number;
  isMobile: boolean;
  generation: number;
  currentKey: string | null;
}) => {
  const refreshList = async () => {
    await refreshUserAppDrafts({
      appId: params.appId,
      guestSpaceId: params.guestSpaceId,
      userCode: params.userCode,
      ttlMs: params.ttlMs,
      expectedGeneration: params.generation,
    });
  };

  const onOpenDraft = (draft: DraftEnvelope) => {
    const url = buildDraftTargetUrl({ draft, isMobile: params.isMobile });
    store.set(isDraftListOpenAtom, false);
    window.location.assign(url);
  };

  const onDeleteDraft = async (draft: DraftEnvelope) => {
    await defaultDraftStore.remove(draft.key);
    if (sessionGeneration !== params.generation) {
      return;
    }
    if (draft.key === params.currentKey) {
      store.set(hasCurrentDraftAtom, false);
      store.set(pendingDraftAtom, null);
      store.set(isDiffExpandedAtom, false);
      activeController?.resume({ resetBaselineFromCurrent: true });
    }
    await refreshList();
  };

  const onClearAllDrafts = async () => {
    const drafts = store.get(draftListAtom);
    if (drafts.length === 0) {
      return;
    }
    const confirmed = await dialog.confirm(
      formatMessage(t('desktop.modal.clearAllConfirm'), drafts.length)
    );
    if (!confirmed || sessionGeneration !== params.generation) {
      return;
    }
    const deletedCount = await defaultDraftStore.clearForUserApp({
      appId: params.appId,
      guestSpaceId: params.guestSpaceId,
      userCode: params.userCode,
    });
    if (sessionGeneration !== params.generation) {
      return;
    }
    store.set(draftListAtom, []);
    store.set(hasCurrentDraftAtom, false);
    store.set(pendingDraftAtom, null);
    store.set(isDiffExpandedAtom, false);
    if (params.currentKey !== null) {
      activeController?.resume({ resetBaselineFromCurrent: true });
    }
    store.set(isDraftListOpenAtom, false);
    toast.success(formatMessage(t('desktop.modal.clearedToast'), deletedCount));
  };

  return {
    onRefreshList: refreshList,
    onOpenDraft,
    onDeleteDraft,
    onClearAllDrafts,
  };
};

const setupEditSession = (params: {
  condition: PluginCondition;
  mode: DraftMode;
  appId: string;
  recordId: string | null;
  targetKey: string;
  initialRecord: RawKintoneRecord;
  isMobile: boolean;
}) => {
  const { condition, mode, appId, recordId, targetKey, initialRecord, isMobile } = params;
  const userCode = getLoginUserCode();
  if (!userCode) {
    cleanupActiveSession();
    return;
  }

  cleanupActiveSession();
  const generation = sessionGeneration;
  const guestSpaceId = GUEST_SPACE_ID ?? '';
  const ttlMs = condition.retentionDays * DAY_MS;
  const draftKey = defaultDraftStore.buildKey({
    appId,
    guestSpaceId,
    userCode,
    mode,
    targetKey,
  });
  activeDraftKey = draftKey;

  store.set(showStatusBarAtom, condition.showStatusBar);
  store.set(currentDraftKeyAtom, draftKey);

  // 自スコープ（同一ユーザー・同一アプリ）の期限切れ・破損エントリのみを掃除対象にする
  defaultDraftStore.scheduleCleanup({ appId, guestSpaceId, userCode, ttlMs });

  const currentRevision = mode === 'edit' ? extractRecordRevision(initialRecord) : null;

  // 既存下書きの有無を非同期確認する間は自動保存を一時停止して開始し、上書き事故を防ぐ
  const controller = createAutosaveController({
    draftStore: defaultDraftStore,
    condition,
    key: draftKey,
    appId,
    guestSpaceId,
    userCode,
    mode,
    targetKey,
    recordId,
    baseRevision: currentRevision,
    initialRecord,
    startPaused: true,
    getCurrentRecord: readCurrentRecordSafe,
    onStatusChange: (status) => {
      if (sessionGeneration !== generation) {
        return;
      }
      store.set(autosaveStatusAtom, status);
      if (status.state === 'quota-exceeded') {
        toast.warning(t('desktop.status.quotaExceeded'));
      }
    },
    onSaved: () => {
      if (sessionGeneration !== generation) {
        return;
      }
      store.set(hasCurrentDraftAtom, true);
      void refreshUserAppDrafts({
        appId,
        guestSpaceId,
        userCode,
        ttlMs,
        expectedGeneration: generation,
      });
    },
    onDraftCleared: () => {
      if (sessionGeneration !== generation) {
        return;
      }
      store.set(hasCurrentDraftAtom, false);
      void refreshUserAppDrafts({
        appId,
        guestSpaceId,
        userCode,
        ttlMs,
        expectedGeneration: generation,
      });
    },
  });
  activeController = controller;
  controller.start();

  const listActions = createSharedListActions({
    appId,
    guestSpaceId,
    userCode,
    ttlMs,
    isMobile,
    generation,
    currentKey: draftKey,
  });

  const applyDraftAndNotify = async (
    envelope: DraftEnvelope,
    metadata: AppFieldMetadata,
    isAuto: boolean
  ): Promise<boolean> => {
    const currentRecord = readCurrentRecordSafe() ?? initialRecord;
    const applied = applyDraftToRecord({
      currentRecord,
      draftFields: envelope.fields,
      condition,
      lookupFieldCodes: metadata.lookupFieldCodes,
    });

    if (applied.appliedFieldCodes.length === 0) {
      toast.info(t('desktop.restore.toast.noFieldsApplied'));
      return true;
    }

    const writeResult = await setCurrentRecordWithRetry({
      record: applied.record as unknown as kintoneAPI.RecordData,
      expectedGeneration: generation,
      allowRetry: isAuto,
    });

    if (!writeResult.ok) {
      console.error('[auto-draft] Failed to restore draft:', writeResult.error);
      if (!isAuto && sessionGeneration === generation) {
        toast.error(t('desktop.restore.toast.restoreFailed'));
      }
      return false;
    }

    const toastMessage = formatMessage(
      isAuto ? t('desktop.restore.toast.autoRestored') : t('desktop.restore.toast.restored'),
      applied.appliedFieldCodes.length
    );

    if (applied.hasFileFieldsInRecord) {
      toast.info(toastMessage, {
        description: t('desktop.restore.fileNote'),
        duration: 6000,
      });
    } else {
      toast.success(toastMessage);
    }
    return true;
  };

  store.set(desktopActionsAtom, {
    ...listActions,
    onRestore: async () => {
      const pending = store.get(pendingDraftAtom);
      if (!pending || sessionGeneration !== generation) {
        return;
      }
      const metadata = await loadAppFieldMetadata(appId);
      if (sessionGeneration !== generation) {
        return;
      }
      const restored = await applyDraftAndNotify(pending.envelope, metadata, false);
      if (sessionGeneration !== generation) {
        return;
      }
      if (restored) {
        store.set(pendingDraftAtom, null);
        store.set(isDiffExpandedAtom, false);
        controller.resume({ lastSavedHash: pending.envelope.snapshotHash });
      }
    },
    onDiscard: async () => {
      await defaultDraftStore.remove(draftKey);
      if (sessionGeneration !== generation) {
        return;
      }
      store.set(pendingDraftAtom, null);
      store.set(isDiffExpandedAtom, false);
      store.set(hasCurrentDraftAtom, false);
      controller.resume({ resetBaselineFromCurrent: true });
      toast.info(t('desktop.restore.toast.discarded'));
      await listActions.onRefreshList();
    },
    onSaveNow: async () => {
      if (controller.isPaused()) {
        // 復元待ち中に手動保存を押した場合は、現在の入力内容で上書きする意図として再開する
        store.set(pendingDraftAtom, null);
        store.set(isDiffExpandedAtom, false);
        controller.resume();
      }
      const result = await controller.saveNow({ force: true });
      if (sessionGeneration !== generation) {
        return;
      }
      if (result?.status === 'saved') {
        toast.success(t('desktop.status.manualSavedToast'));
      } else if (result === null) {
        toast.info(t('desktop.status.manualNoChangesToast'));
      }
    },
    onDeleteCurrent: async () => {
      await defaultDraftStore.remove(draftKey);
      if (sessionGeneration !== generation) {
        return;
      }
      store.set(hasCurrentDraftAtom, false);
      store.set(pendingDraftAtom, null);
      store.set(isDiffExpandedAtom, false);
      controller.resume({ resetBaselineFromCurrent: true });
      toast.info(t('desktop.status.deletedCurrentToast'));
      await listActions.onRefreshList();
    },
  });

  if (document.body) {
    const mount = mountUi(document.body, 'edit-session');
    mount?.render(<EditSessionApp />);
  }

  void (async () => {
    try {
      const [existingDraft, metadata] = await Promise.all([
        defaultDraftStore.load({ key: draftKey, ttlMs }),
        loadAppFieldMetadata(appId),
        listActions.onRefreshList(),
      ]);

      if (sessionGeneration !== generation) {
        return;
      }

      if (!existingDraft) {
        store.set(hasCurrentDraftAtom, false);
        controller.resume();
        return;
      }

      store.set(hasCurrentDraftAtom, true);

      const isRevisionConflict =
        mode === 'edit' &&
        existingDraft.baseRevision !== null &&
        currentRevision !== null &&
        existingDraft.baseRevision !== currentRevision;

      // リビジョン競合がない場合のみ自動復元を試みる（競合時や失敗時は確認 UI へフォールバック）
      if (condition.restoreMode === 'auto' && !isRevisionConflict) {
        const restored = await applyDraftAndNotify(existingDraft, metadata, true);
        if (sessionGeneration !== generation) {
          return;
        }
        if (restored) {
          controller.resume({ lastSavedHash: existingDraft.snapshotHash });
          return;
        }
      }

      const currentRecord = readCurrentRecordSafe() ?? initialRecord;
      const diffs = computeRestoreDiff({
        currentRecord,
        draftFields: existingDraft.fields,
        condition,
        fieldLabels: metadata.fieldLabels,
      });
      const { hasFileField } = extractDraftFields(currentRecord, condition);

      const presentation =
        isRevisionConflict || condition.restoreMode === 'dialog' ? 'dialog' : 'banner';

      store.set(pendingDraftAtom, {
        envelope: existingDraft,
        currentRevision,
        isRevisionConflict,
        diffs,
        hasFileFields: hasFileField,
        presentation,
      });
    } catch (error) {
      console.error('[auto-draft] Unexpected error while initializing draft session:', error);
      if (sessionGeneration === generation) {
        controller.resume();
      }
    }
  })();
};

const { config } = restorePluginConfig();
const activeCondition = config.conditions[0];

type RegisteredEventType = Parameters<typeof manager.add>[0][number];

if (activeCondition && isPluginConditionMet(activeCondition)) {
  const withMobile = <T extends string>(
    desktopEvent: T & RegisteredEventType,
    mobileEvent: `mobile.${T}` & RegisteredEventType
  ): RegisteredEventType[] =>
    activeCondition.enableOnMobile ? [desktopEvent, mobileEvent] : [desktopEvent];

  if (activeCondition.enableOnCreate) {
    manager.add(withMobile('app.record.create.show', 'mobile.app.record.create.show'), (event) => {
      const createEvent = event as unknown as {
        type: string;
        appId: number;
        record: RawKintoneRecord;
        reuse?: boolean;
      };
      const isReuse = Boolean(createEvent.reuse);
      if (isReuse && activeCondition.reuseMode === 'ignore') {
        cleanupActiveSession();
        return event;
      }

      const { targetKey } = resolveCreateTargetKey({
        reuse: isReuse,
        search: window.location.search,
      });

      setupEditSession({
        condition: activeCondition,
        mode: 'create',
        appId: String(createEvent.appId),
        recordId: null,
        targetKey,
        initialRecord: createEvent.record,
        isMobile: isMobileEvent(createEvent.type),
      });
      return event;
    });

    manager.add(
      withMobile('app.record.create.submit.success', 'mobile.app.record.create.submit.success'),
      async (event) => {
        const keyToDelete = activeDraftKey;
        const previousController = cleanupActiveSession();
        // 進行中の IndexedDB 保存トランザクションが完了してから削除し、ゴースト下書きの残存を防ぐ。
        // reuseMode='ignore' 等で activeDraftKey が未設定の場合は無関係な 'new' 下書きを消さない。
        if (previousController) {
          await previousController.waitForIdle();
        }
        if (keyToDelete) {
          await defaultDraftStore.remove(keyToDelete);
        }
        return event;
      }
    );
  }

  if (activeCondition.enableOnEdit) {
    manager.add(withMobile('app.record.edit.show', 'mobile.app.record.edit.show'), (event) => {
      const editEvent = event as unknown as {
        type: string;
        appId: number;
        recordId: number;
        record: RawKintoneRecord;
      };
      const recordId = String(editEvent.recordId);

      setupEditSession({
        condition: activeCondition,
        mode: 'edit',
        appId: String(editEvent.appId),
        recordId,
        targetKey: recordId,
        initialRecord: editEvent.record,
        isMobile: isMobileEvent(editEvent.type),
      });
      return event;
    });

    manager.add(
      withMobile('app.record.edit.submit.success', 'mobile.app.record.edit.submit.success'),
      async (event) => {
        const submitEvent = event as unknown as {
          appId: number;
          recordId: number;
        };
        const keyToDelete = activeDraftKey;
        const previousController = cleanupActiveSession();
        if (previousController) {
          await previousController.waitForIdle();
        }

        if (keyToDelete) {
          await defaultDraftStore.remove(keyToDelete);
        } else {
          const userCode = getLoginUserCode();
          if (userCode) {
            const recordId = String(submitEvent.recordId);
            const fallbackKey = defaultDraftStore.buildKey({
              appId: String(submitEvent.appId),
              guestSpaceId: GUEST_SPACE_ID ?? '',
              userCode,
              mode: 'edit',
              targetKey: recordId,
            });
            await defaultDraftStore.remove(fallbackKey);
          }
        }
        return event;
      }
    );
  }

  manager.add(withMobile('app.record.index.show', 'mobile.app.record.index.show'), (event) => {
    const indexEvent = event as unknown as {
      type: string;
      appId: number;
    };

    cleanupActiveSession();

    if (!activeCondition.showIndexBadge) {
      return event;
    }

    const userCode = getLoginUserCode();
    if (!userCode) {
      return event;
    }

    const generation = sessionGeneration;
    const appId = String(indexEvent.appId);
    const guestSpaceId = GUEST_SPACE_ID ?? '';
    const ttlMs = activeCondition.retentionDays * DAY_MS;
    const isMobile = isMobileEvent(indexEvent.type);

    store.set(showIndexBadgeAtom, true);

    defaultDraftStore.scheduleCleanup({ appId, guestSpaceId, userCode, ttlMs });

    const listActions = createSharedListActions({
      appId,
      guestSpaceId,
      userCode,
      ttlMs,
      isMobile,
      generation,
      currentKey: null,
    });

    store.set(desktopActionsAtom, {
      ...defaultDesktopActions,
      ...listActions,
    });

    // ヘッダー領域のスタッキングコンテキスト干渉を避けるため、
    // バッジはヘッダーへ、全画面モーダルは document.body へ分離してマウントする。
    const headerSpace = resolveIndexHeaderSpace(isMobile);
    if (headerSpace) {
      const badgeMount = mountUi(headerSpace, 'index-badge');
      badgeMount?.render(<IndexBadgeApp />);
    }
    if (document.body) {
      const modalMount = mountUi(document.body, 'index-modal');
      modalMount?.render(<IndexModalApp />);
    }

    void listActions.onRefreshList();
    return event;
  });

  manager.add(withMobile('app.record.detail.show', 'mobile.app.record.detail.show'), (event) => {
    cleanupActiveSession();
    return event;
  });
}
