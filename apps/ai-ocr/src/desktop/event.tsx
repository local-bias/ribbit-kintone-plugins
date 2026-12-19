import { Card, Inline, rbToast, ToastViewport } from '@repo/design-system';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import type { ReactNode } from 'react';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import { isAiConfigured, isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { CreateEditOcrPanel } from './components/create-edit-ocr-panel';
import { DetailOcrBar } from './components/detail-ocr-bar';
import {
  clearPendingAutoAttachments,
  consumePendingPostSaveToast,
  flushPendingAutoAttachments,
  hasPendingAutoAttachments,
  isMobileEventType,
  resolveAppId,
  resolveHeaderSpaceElement,
  resolveRecordId,
  resolveSpaceElement,
  setPendingPostSaveToast,
} from './kintone-helpers';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];
let toastMounted = false;

const unmountAll = (): void => {
  toastMounted = false;
  while (activeMounts.length > 0) {
    const mount = activeMounts.pop();
    try {
      mount?.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
};

const ensureToastHost = (): void => {
  if (toastMounted) return;
  const toastMount = mountShadowRoot({
    container: document.body,
    key: `${PLUGIN_ID}-toast`,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  toastMount.render(<ToastViewport closeLabel={t('desktop.common.close')} />);
  activeMounts.push(toastMount);
  toastMounted = true;
};

const mountInto = (
  container: HTMLElement,
  key: string,
  element: ReactNode,
  inlineHost: boolean
): void => {
  const mount = mountShadowRoot({
    container,
    key,
    surface: 'desktop',
    inlineHost,
    styleSheets: getDesktopShadowStyleSheets(),
  });
  if (inlineHost) {
    mount.host.style.marginLeft = '8px';
    mount.host.style.verticalAlign = 'middle';
  }
  mount.render(element);
  activeMounts.push(mount);
};

const mountFloatingDock = (key: string, element: ReactNode): void => {
  const mount = mountShadowRoot({
    container: document.body,
    key,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  mount.render(
    <div className='fixed right-6 bottom-6 z-40 max-w-full'>
      <Card padding='sm' elevation={2}>
        {element}
      </Card>
    </div>
  );
  activeMounts.push(mount);
};

// 一覧画面への遷移時は既存マウントと保留ファイルをクリーンアップ
manager.add(['app.record.index.show', 'mobile.app.record.index.show'], (event) => {
  unmountAll();
  clearPendingAutoAttachments();
  return event;
});

// レコード作成・編集画面（PC / モバイル）
manager.add(
  [
    'app.record.create.show',
    'app.record.edit.show',
    'mobile.app.record.create.show',
    'mobile.app.record.edit.show',
  ],
  (event) => {
    unmountAll();
    clearPendingAutoAttachments();

    const { config } = restorePluginConfig();
    if (!isAiConfigured(config.common)) {
      return event;
    }

    const mobile = isMobileEventType(event.type);
    const activeConditions = config.conditions.filter(
      (c) => isPluginConditionMet(c) && c.enableOnCreateEdit && (!mobile || c.enableOnMobile)
    );
    if (activeConditions.length === 0) {
      return event;
    }

    const appId = resolveAppId(event.appId);
    if (!appId) return event;

    ensureToastHost();

    const autoPlacedConditions = activeConditions.filter(
      (c) => c.createEditPlacement === 'header' || c.createEditSpaceId.trim() === ''
    );
    if (autoPlacedConditions.length > 0) {
      const headerSpace = resolveHeaderSpaceElement(event.type);
      if (headerSpace) {
        mountInto(
          headerSpace,
          `${PLUGIN_ID}-create-edit-header`,
          <Inline gap='xs' align='center' wrap>
            {autoPlacedConditions.map((condition) => (
              <CreateEditOcrPanel
                key={condition.id}
                common={config.common}
                condition={condition}
                appId={appId}
                eventType={event.type}
                variant='header'
                mobile={mobile}
              />
            ))}
          </Inline>,
          !mobile
        );
      } else {
        // PC の作成・編集画面では標準ヘッダースペースが存在しないため、右下フローティングドックへ描画
        mountFloatingDock(
          `${PLUGIN_ID}-create-edit-floating`,
          <Inline gap='xs' align='center' wrap>
            {autoPlacedConditions.map((condition) => (
              <CreateEditOcrPanel
                key={condition.id}
                common={config.common}
                condition={condition}
                appId={appId}
                eventType={event.type}
                variant='floating'
                mobile={mobile}
              />
            ))}
          </Inline>
        );
      }
    }

    const spaceConditions = activeConditions.filter(
      (c) => c.createEditPlacement === 'space' && c.createEditSpaceId.trim() !== ''
    );
    for (const condition of spaceConditions) {
      const spaceEl = resolveSpaceElement(event.type, condition.createEditSpaceId);
      if (spaceEl) {
        mountInto(
          spaceEl,
          `${PLUGIN_ID}-create-edit-space-${condition.id}`,
          <CreateEditOcrPanel
            common={config.common}
            condition={condition}
            appId={appId}
            eventType={event.type}
            variant='space'
            mobile={mobile}
          />,
          false
        );
      }
    }

    return event;
  }
);

// レコード保存成功後: OCR読み取り元ファイルの自動添付処理
manager.add(
  [
    'app.record.create.submit.success',
    'app.record.edit.submit.success',
    'mobile.app.record.create.submit.success',
    'mobile.app.record.edit.submit.success',
  ],
  async (event) => {
    if (!hasPendingAutoAttachments()) {
      return event;
    }
    const appId = resolveAppId(event.appId);
    const recordId = resolveRecordId(event.recordId);
    if (!appId || !recordId) {
      clearPendingAutoAttachments();
      return event;
    }

    const { attachedCount, failed } = await flushPendingAutoAttachments({ appId, recordId });
    if (failed) {
      setPendingPostSaveToast({ tone: 'warning', message: t('desktop.autoAttach.failed') });
    } else if (attachedCount > 0) {
      setPendingPostSaveToast({ tone: 'success', message: t('desktop.autoAttach.success') });
    }
    return event;
  }
);

// レコード詳細画面（PC / モバイル）: 標準添付ファイルからAI-OCR実行
manager.add(['app.record.detail.show', 'mobile.app.record.detail.show'], (event) => {
  unmountAll();
  clearPendingAutoAttachments();

  // 直前の保存成功後イベントで記録された自動添付結果トーストがあれば確実に表示する
  const postSaveToast = consumePendingPostSaveToast();
  if (postSaveToast) {
    ensureToastHost();
    if (postSaveToast.tone === 'warning') {
      rbToast.warning(postSaveToast.message);
    } else {
      rbToast.success(postSaveToast.message);
    }
  }

  const { config } = restorePluginConfig();
  if (!isAiConfigured(config.common)) {
    return event;
  }

  const mobile = isMobileEventType(event.type);
  const activeConditions = config.conditions.filter(
    (c) => isPluginConditionMet(c) && c.enableOnDetail && (!mobile || c.enableOnMobile)
  );
  if (activeConditions.length === 0) {
    return event;
  }

  const appId = resolveAppId(event.appId);
  const recordId = resolveRecordId(event.recordId);
  if (!appId || !recordId) return event;

  ensureToastHost();

  const headerConditions = activeConditions.filter(
    (c) => c.detailPlacement === 'header' || c.detailSpaceId.trim() === ''
  );
  if (headerConditions.length > 0) {
    const headerSpace = resolveHeaderSpaceElement(event.type);
    if (headerSpace) {
      mountInto(
        headerSpace,
        `${PLUGIN_ID}-detail-header`,
        <Inline gap='xs' align='center' wrap>
          {headerConditions.map((condition) => (
            <DetailOcrBar
              key={condition.id}
              common={config.common}
              condition={condition}
              record={event.record}
              appId={appId}
              recordId={recordId}
              mobile={mobile}
            />
          ))}
        </Inline>,
        !mobile
      );
    }
  }

  const spaceConditions = activeConditions.filter(
    (c) => c.detailPlacement === 'space' && c.detailSpaceId.trim() !== ''
  );
  for (const condition of spaceConditions) {
    const spaceEl = resolveSpaceElement(event.type, condition.detailSpaceId);
    if (spaceEl) {
      mountInto(
        spaceEl,
        `${PLUGIN_ID}-detail-space-${condition.id}`,
        <DetailOcrBar
          common={config.common}
          condition={condition}
          record={event.record}
          appId={appId}
          recordId={recordId}
          mobile={mobile}
        />,
        false
      );
    }
  }

  return event;
});
