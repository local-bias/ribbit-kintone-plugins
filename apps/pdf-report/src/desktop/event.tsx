import {
  getAppId,
  getHeaderSpace,
  getRecordId,
  getSpaceElement,
} from '@konomi-app/kintone-utilities';
import { ToastViewport } from '@repo/design-system';
import { mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, isTemplateAppConfigured, restorePluginConfig } from '@/lib/plugin';
import { BulkExportButton } from './components/bulk-export-dialog';
import { DetailExportBar } from './components/detail-export-bar';
import { applyDesktopMountSpacing, type DesktopMountPlacement } from './mount-spacing';
import { getDesktopShadowStyleSheets } from './shadow-styles';

const activeMounts: ShadowRootMount[] = [];

const unmountAll = (): void => {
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
  const toastMount = mountShadowRoot({
    container: document.body,
    key: `${PLUGIN_ID}-toast`,
    surface: 'desktop',
    styleSheets: getDesktopShadowStyleSheets(),
  });
  toastMount.render(<ToastViewport />);
  activeMounts.push(toastMount);
};

const mountInto = (
  container: HTMLElement,
  key: string,
  element: React.ReactNode,
  placement: DesktopMountPlacement
): void => {
  const mount = mountShadowRoot({
    container,
    key,
    surface: 'desktop',
    inlineHost: true,
    styleSheets: getDesktopShadowStyleSheets(),
  });
  applyDesktopMountSpacing(mount.host, placement);
  mount.render(element);
  activeMounts.push(mount);
};

// 作成・編集画面へ遷移した際は既存マウントをクリーンアップ
manager.add(['app.record.create.show', 'app.record.edit.show'], (event) => {
  unmountAll();
  return event;
});

// レコード詳細画面: 単一PDF出力（プレビュー / 即ダウンロード）
manager.add(['app.record.detail.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common)) {
    return event;
  }

  const detailConditions = config.conditions.filter(
    (c) => isPluginConditionMet(c) && c.detailOutput.enabled
  );
  if (detailConditions.length === 0) {
    return event;
  }

  ensureToastHost();

  const appId = String(getAppId() ?? '');
  const recordId = String(getRecordId() ?? '');

  const headerConditions = detailConditions.filter((c) => c.detailOutput.placement === 'header');
  if (headerConditions.length > 0) {
    const headerSpace = getHeaderSpace(event.type);
    if (headerSpace) {
      mountInto(
        headerSpace,
        `${PLUGIN_ID}-detail-header`,
        <DetailExportBar
          common={config.common}
          conditions={headerConditions}
          record={event.record}
          recordId={recordId}
          appId={appId}
        />,
        'detail-header'
      );
    }
  }

  const spaceConditions = detailConditions.filter(
    (c) => c.detailOutput.placement === 'space' && c.detailOutput.spaceFieldId.trim() !== ''
  );
  for (const condition of spaceConditions) {
    const spaceEl = getSpaceElement(condition.detailOutput.spaceFieldId.trim());
    if (spaceEl) {
      mountInto(
        spaceEl,
        `${PLUGIN_ID}-detail-space-${condition.id}`,
        <DetailExportBar
          common={config.common}
          conditions={[condition]}
          record={event.record}
          recordId={recordId}
          appId={appId}
        />,
        'detail-space'
      );
    }
  }

  return event;
});

// レコード一覧画面: 複数レコード一括出力（ZIP / 結合PDF）
manager.add(['app.record.index.show'], (event) => {
  unmountAll();

  const { config } = restorePluginConfig();
  if (!isTemplateAppConfigured(config.common)) {
    return event;
  }

  const indexConditions = config.conditions.filter(
    (c) => isPluginConditionMet(c) && c.indexOutput.enabled
  );
  if (indexConditions.length === 0) {
    return event;
  }

  const headerSpace = getHeaderSpace(event.type);
  if (!headerSpace) {
    return event;
  }

  ensureToastHost();

  const appId = String(getAppId() ?? '');
  mountInto(
    headerSpace,
    `${PLUGIN_ID}-index-bulk`,
    <BulkExportButton
      common={config.common}
      conditions={indexConditions}
      appId={appId}
      displayedRecords={event.records ?? []}
    />,
    'index-header'
  );

  return event;
});
