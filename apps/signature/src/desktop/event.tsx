import {
  downloadFile,
  getRecord,
  type kintoneAPI,
  updateRecord,
  uploadFile,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { mountShadowApp, type ShadowMount } from '@repo/shadow-dom';
import { toast } from '@repo/ui/web-components';
import { PLUGIN_NAME } from '@/lib/constants';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, isProd, PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isValidImageBlob } from '@/lib/image';
import {
  buildAttachmentUpdatePayload,
  extractRecordRevision,
  getLatestImageAttachment,
  hideFileFieldSafely,
  type PendingFieldUpload,
  type RecordLike,
  resolveSpaceElement,
} from '@/lib/kintone-signature';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import type { TargetEvent } from '@/schema/image';
import type { PluginCondition } from '@/schema/plugin-config';
import SignaturePadApp from './components/signature-pad-app';
import { getDesktopShadowStyleSheets } from './shadow-styles';
import {
  clearAllSessionSignatures,
  consumeDeferredSubmitError,
  hasUnconfirmedSignatures,
  pendingSignaturesAtom,
  saveDeferredSubmitError,
  sessionContextAtom,
  setExistingLoading,
  setSavedSignature,
} from './state';

type RecordShowEvent = {
  type: string;
  appId: number;
  recordId?: number;
  record: kintoneAPI.RecordData;
};

type RecordSubmitEvent = {
  type: string;
  appId: number;
  recordId?: number;
  record: kintoneAPI.RecordData;
  error?: string;
};

type RecordSubmitSuccessEvent = {
  type: string;
  appId: number;
  recordId: number;
  record: kintoneAPI.RecordData;
};

const { config } = restorePluginConfig();
const validConditions = config.conditions.filter(isPluginConditionMet);

let sessionGeneration = 0;
let activeMounts: ShadowMount[] = [];

const isMobileEvent = (eventType: string): boolean => eventType.startsWith('mobile.');

const unmountAll = (): void => {
  for (const mount of activeMounts) {
    try {
      mount.unmount();
    } catch (error) {
      console.error(`[${PLUGIN_NAME}] Failed to unmount Shadow DOM root:`, error);
    }
  }
  activeMounts = [];
};

const cleanupSession = (): void => {
  sessionGeneration += 1;
  unmountAll();
  clearAllSessionSignatures();
  store.set(sessionContextAtom, null);
};

const loadExistingDetailSignature = async (params: {
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
  expectedGeneration: number;
}): Promise<void> => {
  const { condition, record, expectedGeneration } = params;
  const latestImage = getLatestImageAttachment(record, condition.targetFileFieldCode);
  if (!latestImage) {
    return;
  }

  setExistingLoading(condition.id, true);
  try {
    const blob = await downloadFile({
      fileKey: latestImage.fileKey,
      guestSpaceId: GUEST_SPACE_ID,
      debug: !isProd,
    });

    if (sessionGeneration !== expectedGeneration) {
      return;
    }

    if (!isValidImageBlob(blob)) {
      console.warn(
        `[${PLUGIN_NAME}] Downloaded attachment is not a valid image blob (type=${blob.type}, size=${blob.size}).`
      );
      return;
    }

    const previewUrl = URL.createObjectURL(blob);
    setSavedSignature(condition.id, {
      previewUrl,
      fileName: latestImage.name,
      byteSize: Number(latestImage.size) || blob.size,
      source: 'existing',
    });
  } catch (error) {
    console.warn(`[${PLUGIN_NAME}] Failed to load existing signature preview:`, error);
  } finally {
    if (sessionGeneration === expectedGeneration) {
      setExistingLoading(condition.id, false);
    }
  }
};

const mountConditionsForEvent = (mode: TargetEvent, event: RecordShowEvent): void => {
  cleanupSession();

  const isMobile = isMobileEvent(event.type);
  const matchingConditions = validConditions.filter(
    (condition) => condition.targetEvents.includes(mode) && (!isMobile || condition.enableOnMobile)
  );

  // 詳細画面への遷移直後に、作成・編集保存時の署名添付エラーが残っていれば通知する
  if (mode === 'detail' && event.recordId !== undefined) {
    const deferredError = consumeDeferredSubmitError({
      appId: String(event.appId),
      recordId: String(event.recordId),
    });
    if (deferredError) {
      toast.error(deferredError, { duration: 8000 });
    }
  }

  if (matchingConditions.length === 0) {
    return;
  }

  const generation = sessionGeneration;
  store.set(sessionContextAtom, {
    appId: String(event.appId),
    recordId: event.recordId !== undefined ? String(event.recordId) : null,
    mode,
    isMobile,
    generation,
  });

  const mountedSpaces = new Set<string>();

  for (const condition of matchingConditions) {
    if (mountedSpaces.has(condition.targetSpaceId)) {
      console.warn(
        `[${PLUGIN_NAME}] スペースID "${condition.targetSpaceId}" に複数の条件が重複設定されています。先頭の条件のみ適用します。`
      );
      continue;
    }

    const spaceElement = resolveSpaceElement(condition.targetSpaceId);
    if (!spaceElement) {
      console.warn(
        `[${PLUGIN_NAME}] スペースID "${condition.targetSpaceId}" が見つかりませんでした。`
      );
      continue;
    }

    if (condition.hideVanillaFileField && (mode === 'create' || mode === 'edit')) {
      hideFileFieldSafely(condition.targetFileFieldCode);
    }

    try {
      const mount = mountShadowApp({
        container: spaceElement,
        key: `${PLUGIN_ID}-${condition.id}`,
        styleSheets: getDesktopShadowStyleSheets(),
      });
      mount.render(<SignaturePadApp condition={condition} />);
      activeMounts.push(mount);
      mountedSpaces.add(condition.targetSpaceId);
    } catch (error) {
      console.error(`[${PLUGIN_NAME}] Failed to mount signature pad:`, error);
      continue;
    }

    if (mode === 'detail') {
      void loadExistingDetailSignature({
        condition,
        record: event.record,
        expectedGeneration: generation,
      });
    }
  }
};

const flushPendingSignaturesOnSubmitSuccess = async (
  event: RecordSubmitSuccessEvent
): Promise<void> => {
  const pendingList = Object.values(store.get(pendingSignaturesAtom));
  if (pendingList.length === 0) {
    cleanupSession();
    return;
  }

  try {
    const uploads: PendingFieldUpload[] = await Promise.all(
      pendingList.map(async (item) => {
        const uploadResponse = await uploadFile({
          file: {
            name: item.fileName,
            data: item.blob,
          },
          guestSpaceId: GUEST_SPACE_ID,
          debug: !isProd,
        });

        if (!uploadResponse?.fileKey) {
          throw new Error(`uploadFile returned empty fileKey for ${item.fileName}`);
        }

        return {
          fieldCode: item.targetFileFieldCode,
          saveMode: item.saveMode,
          file: {
            fileKey: uploadResponse.fileKey,
            name: item.fileName,
            contentType: item.blob.type,
            size: String(item.byteSize),
          },
        };
      })
    );

    let currentRecord: RecordLike = event.record;
    try {
      currentRecord = await getRecord({
        app: event.appId,
        id: event.recordId,
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });
    } catch {
      // getRecord が利用できない場合はイベントのレコード情報にフォールバック
    }

    const payload = buildAttachmentUpdatePayload({
      currentRecord,
      uploads,
    });

    if (Object.keys(payload).length > 0) {
      const revision = extractRecordRevision(currentRecord);
      await updateRecord({
        app: event.appId,
        id: event.recordId,
        record: payload,
        ...(revision !== undefined ? { revision } : {}),
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });
      toast.success(t('desktop.toast.savedSubmit'));
    }
  } catch (error) {
    console.error(`[${PLUGIN_NAME}] Failed to attach confirmed signatures on submit:`, error);
    const errorMessage = t('desktop.toast.saveFailed');
    // PC 作成画面などフルページ遷移を伴うケースでも遷移先の詳細画面で失敗を確実に通知する
    saveDeferredSubmitError({
      appId: String(event.appId),
      recordId: String(event.recordId),
      message: errorMessage,
    });
    toast.error(errorMessage);
  } finally {
    cleanupSession();
  }
};

if (validConditions.length > 0) {
  const anyMobile = validConditions.some((c) => c.enableOnMobile);

  const registerShow = (
    mode: TargetEvent,
    desktopEvent: 'app.record.create.show' | 'app.record.edit.show' | 'app.record.detail.show',
    mobileEvent:
      | 'mobile.app.record.create.show'
      | 'mobile.app.record.edit.show'
      | 'mobile.app.record.detail.show'
  ) => {
    const events = anyMobile ? [desktopEvent, mobileEvent] : [desktopEvent];
    manager.add(events, (event) => {
      mountConditionsForEvent(mode, event as unknown as RecordShowEvent);
      return event;
    });
  };

  registerShow('create', 'app.record.create.show', 'mobile.app.record.create.show');
  registerShow('edit', 'app.record.edit.show', 'mobile.app.record.edit.show');
  registerShow('detail', 'app.record.detail.show', 'mobile.app.record.detail.show');

  // 作成・編集画面で未確定の描画や描き直し中のまま保存してデータ消失する事故を防止
  const beforeSubmitEvents = anyMobile
    ? ([
        'app.record.create.submit',
        'app.record.edit.submit',
        'mobile.app.record.create.submit',
        'mobile.app.record.edit.submit',
      ] as const)
    : (['app.record.create.submit', 'app.record.edit.submit'] as const);

  manager.add([...beforeSubmitEvents], (event) => {
    const submitEvent = event as unknown as RecordSubmitEvent;
    if (hasUnconfirmedSignatures()) {
      submitEvent.error = t('desktop.submit.unconfirmedError');
    }
    return event;
  });

  const submitSuccessEvents = anyMobile
    ? ([
        'app.record.create.submit.success',
        'app.record.edit.submit.success',
        'mobile.app.record.create.submit.success',
        'mobile.app.record.edit.submit.success',
      ] as const)
    : (['app.record.create.submit.success', 'app.record.edit.submit.success'] as const);

  manager.add([...submitSuccessEvents], async (event) => {
    await flushPendingSignaturesOnSubmitSuccess(event as unknown as RecordSubmitSuccessEvent);
    return event;
  });

  const indexEvents = anyMobile
    ? (['app.record.index.show', 'mobile.app.record.index.show'] as const)
    : (['app.record.index.show'] as const);

  manager.add([...indexEvents], (event) => {
    cleanupSession();
    return event;
  });
}
