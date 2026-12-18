import { rbToast, type ToastPlacement, ToastViewport } from '@repo/design-system';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import type { ReactNode } from 'react';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, PLUGIN_ID } from '@/lib/global';
import { consumePendingTemplate } from '@/lib/pending-template';
import { isPluginConditionMet, isTemplateAppConfigured, restorePluginConfig } from '@/lib/plugin';
import { applyTemplateToRecord, type RecordLike } from '@/lib/template-engine';
import { fetchTemplateById } from '@/lib/template-repository';
import type { OverwriteMode, PluginConfig, TargetScope } from '@/schema/plugin-config';
import { IndexCreateButton } from './components/index-create-button';
import { RecordHeaderBar } from './components/record-header-bar';
import { SpaceTemplateButton } from './components/space-template-button';
import { getCachedFormFields } from './form-fields-cache';
import {
  isMobileEventType,
  resolveAppId,
  resolveHeaderSpaceElement,
  resolveSpaceElement,
} from './kintone-dom';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];
let mountEpoch = 0;

const unmountAll = (): void => {
  mountEpoch += 1;
  while (activeMounts.length > 0) {
    const mount = activeMounts.pop();
    try {
      mount?.unmount();
    } catch {
      // アンマウント時の例外は後続処理を阻害しないよう無視
    }
  }
};

const ensureToastHost = (placement: ToastPlacement = 'bottom-right'): void => {
  const toastMount = mountShadowRoot({
    container: document.body,
    key: `${PLUGIN_ID}-toast`,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  toastMount.render(<ToastViewport placement={placement} />);
  activeMounts.push(toastMount);
};

const mountInline = (
  container: HTMLElement,
  key: string,
  element: ReactNode,
  spacing: 'header' | 'space' = 'header'
): void => {
  const mount = mountShadowRoot({
    container,
    key,
    surface: 'desktop',
    inlineHost: true,
    styleSheets: getDesktopShadowStyleSheets(),
  });
  if (spacing === 'header') {
    mount.host.style.marginLeft = '8px';
    mount.host.style.verticalAlign = 'middle';
  } else {
    mount.host.style.marginRight = '8px';
    mount.host.style.marginBottom = '4px';
    mount.host.style.verticalAlign = 'middle';
  }
  mount.render(element);
  activeMounts.push(mount);
};

const mountFloating = (key: string, element: ReactNode): void => {
  const mount = mountShadowRoot({
    container: document.body,
    key,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  mount.render(element);
  activeMounts.push(mount);
};

const mountRecordEditControls = (params: {
  eventType: string;
  appId: string;
  mode: 'create' | 'edit';
  config: PluginConfig;
}): void => {
  const { eventType, appId, mode, config } = params;
  const mobile = isMobileEventType(eventType);
  const { templateApp, recordHeader } = config.common;

  const showApply =
    mode === 'create' ? recordHeader.enableApplyOnCreate : recordHeader.enableApplyOnEdit;
  const showSave =
    mode === 'create' ? recordHeader.enableSaveOnCreate : recordHeader.enableSaveOnEdit;

  const activeConditions = config.conditions.filter(
    (c) => isPluginConditionMet(c) && (mode === 'create' ? c.showOnCreate : c.showOnEdit)
  );

  if (!showApply && !showSave && activeConditions.length === 0) {
    return;
  }

  const headerSpace = showApply || showSave ? resolveHeaderSpaceElement(eventType) : null;
  const usesFloatingBar = (showApply || showSave) && !headerSpace;

  ensureToastHost(usesFloatingBar ? 'bottom-left' : 'bottom-right');

  if (showApply || showSave) {
    if (headerSpace) {
      mountInline(
        headerSpace,
        `${PLUGIN_ID}-${mode}-header`,
        <RecordHeaderBar
          eventType={eventType}
          templateApp={templateApp}
          headerConfig={recordHeader}
          appId={appId}
          showApply={showApply}
          showSave={showSave}
          floating={false}
          mobile={mobile}
        />,
        'header'
      );
    } else {
      mountFloating(
        `${PLUGIN_ID}-${mode}-floating`,
        <RecordHeaderBar
          eventType={eventType}
          templateApp={templateApp}
          headerConfig={recordHeader}
          appId={appId}
          showApply={showApply}
          showSave={showSave}
          floating={true}
          mobile={mobile}
        />
      );
    }
  }

  for (const condition of activeConditions) {
    const spaceElement = resolveSpaceElement(eventType, condition.spaceFieldId);
    if (!spaceElement) {
      continue;
    }
    mountInline(
      spaceElement,
      `${PLUGIN_ID}-space-${condition.id}`,
      <SpaceTemplateButton
        eventType={eventType}
        templateApp={templateApp}
        condition={condition}
        appId={appId}
        mobile={mobile}
      />,
      'space'
    );
  }
};

const applyInitialTemplateToCreateEvent = async (params: {
  config: PluginConfig;
  appId: string;
  record: RecordLike;
  isReuse: boolean;
}): Promise<{ appliedName: string; appliedCount: number } | { error: string } | null> => {
  const { config, appId, record, isReuse } = params;
  const { templateApp, recordHeader } = config.common;

  const pending = consumePendingTemplate(PLUGIN_ID, appId);
  let templateRecordId = '';
  let scope: TargetScope = recordHeader.defaultTargetScope;
  let targetFieldCodes: readonly string[] = recordHeader.defaultTargetFieldCodes;
  let excludeFieldCodes: readonly string[] = recordHeader.defaultExcludeFieldCodes;
  let overwriteMode: OverwriteMode = recordHeader.defaultOverwriteMode;

  if (pending) {
    templateRecordId = pending.templateRecordId;
    scope = pending.targetScope;
    targetFieldCodes = pending.targetFieldCodes;
    excludeFieldCodes = pending.excludeFieldCodes;
    overwriteMode = pending.overwriteMode;
  } else if (!isReuse && recordHeader.autoApplyTemplateRecordId.trim()) {
    templateRecordId = recordHeader.autoApplyTemplateRecordId.trim();
  }

  if (!templateRecordId) {
    return null;
  }

  try {
    const [template, formFields] = await Promise.all([
      fetchTemplateById({
        templateApp,
        recordId: templateRecordId,
        guestSpaceId: GUEST_SPACE_ID,
      }),
      getCachedFormFields(appId),
    ]);

    if (!template.payload) {
      return { error: `テンプレート「${template.name}」のデータ形式が不正です。` };
    }

    const result = applyTemplateToRecord({
      record,
      payload: template.payload,
      scope,
      targetFieldCodes,
      excludeFieldCodes,
      overwriteMode,
      formFields,
      mutate: true,
    });

    return {
      appliedName: template.name,
      appliedCount: result.appliedFields.length,
    };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? `テンプレートの自動適用に失敗しました: ${err.message}`
          : 'テンプレートの自動適用に失敗しました。',
    };
  }
};

// ─── レコード一覧画面（PC / モバイル）──────────────────

manager.add(['app.record.index.show', 'mobile.app.record.index.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common) || !config.common.indexCreate.enabled) {
    return event;
  }

  const headerSpace = resolveHeaderSpaceElement(event.type);
  if (!headerSpace) {
    return event;
  }

  const appId = resolveAppId((event as { appId?: number }).appId);
  if (!appId) {
    return event;
  }

  ensureToastHost();
  mountInline(
    headerSpace,
    `${PLUGIN_ID}-index-create`,
    <IndexCreateButton
      templateApp={config.common.templateApp}
      indexCreate={config.common.indexCreate}
      appId={appId}
      mobile={isMobileEventType(event.type)}
    />,
    'header'
  );

  return event;
});

// ─── 新規レコード作成画面（PC / モバイル）────────────────

manager.add(['app.record.create.show', 'mobile.app.record.create.show'], async (event) => {
  unmountAll();
  const epoch = mountEpoch;

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common)) {
    return event;
  }

  const createEvent = event as unknown as {
    type: string;
    appId?: number;
    record: RecordLike;
    reuse?: boolean;
  };
  const appId = resolveAppId(createEvent.appId);
  if (!appId) {
    return event;
  }

  const initialResult = await applyInitialTemplateToCreateEvent({
    config,
    appId,
    record: createEvent.record,
    isReuse: Boolean(createEvent.reuse),
  });

  // 非同期取得中に別画面へ遷移していた場合は残留マウントやトースト通知を行わない
  if (epoch !== mountEpoch) {
    return event;
  }

  mountRecordEditControls({
    eventType: createEvent.type,
    appId,
    mode: 'create',
    config,
  });

  if (initialResult) {
    if (activeMounts.length === 0) {
      ensureToastHost();
    }
    if ('error' in initialResult) {
      rbToast.error(initialResult.error);
    } else if (initialResult.appliedCount > 0) {
      rbToast.success(
        `テンプレート「${initialResult.appliedName}」を適用しました（${initialResult.appliedCount}項目）`
      );
    } else {
      rbToast.warning(
        `テンプレート「${initialResult.appliedName}」から適用できるフィールドがありませんでした。`
      );
    }
  }

  return event;
});

// ─── レコード編集画面（PC / モバイル）──────────────────

manager.add(['app.record.edit.show', 'mobile.app.record.edit.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common)) {
    return event;
  }

  const appId = resolveAppId((event as { appId?: number }).appId);
  if (!appId) {
    return event;
  }

  mountRecordEditControls({
    eventType: event.type,
    appId,
    mode: 'edit',
    config,
  });

  return event;
});

// ─── レコード詳細画面（PC / モバイル）──────────────────

manager.add(['app.record.detail.show', 'mobile.app.record.detail.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common) || !config.common.recordHeader.enableSaveOnDetail) {
    return event;
  }

  const headerSpace = resolveHeaderSpaceElement(event.type);
  if (!headerSpace) {
    return event;
  }

  const detailEvent = event as unknown as {
    type: string;
    appId?: number;
    record: RecordLike;
  };
  const appId = resolveAppId(detailEvent.appId);
  if (!appId) {
    return event;
  }

  ensureToastHost();
  mountInline(
    headerSpace,
    `${PLUGIN_ID}-detail-header`,
    <RecordHeaderBar
      eventType={detailEvent.type}
      templateApp={config.common.templateApp}
      headerConfig={config.common.recordHeader}
      appId={appId}
      showApply={false}
      showSave={true}
      staticRecord={detailEvent.record}
      floating={false}
      mobile={isMobileEventType(detailEvent.type)}
    />,
    'header'
  );

  return event;
});
