import { getQueryCondition } from '@konomi-app/kintone-utilities';
import {
  lazyStyleSheet,
  renderShadowDesktop,
  type ShadowRootMount,
} from '@repo/design-system/shadow';
import { store } from '@repo/jotai';
import { isCurrentUserAllowedByRules } from '@/kintone-adapter';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { isPluginConditionMet, restorePluginConfig } from '@/lib/plugin';
import { shouldShowButtonForView } from '@/schema/plugin-config';
import modalCss from '@/styles/desktop-modal.css?inline';
import { DesktopApp } from './app';
import { abortActiveOperation, desktopContextAtom, modalOpenAtom } from './states/wizard';

const getDesktopStyleSheet = lazyStyleSheet(modalCss);

let desktopMount: ShadowRootMount | null = null;
let renderSeq = 0;

const unmountAll = (): void => {
  renderSeq++;
  abortActiveOperation();
  store.set(modalOpenAtom, false);
  if (desktopMount) {
    try {
      desktopMount.unmount();
    } catch {
      // ignore unmount error
    } finally {
      desktopMount = null;
    }
  }
};

manager.add(['app.record.index.show'], async (event) => {
  if (event.type.startsWith('mobile.')) {
    return event;
  }

  const seq = ++renderSeq;
  const { config } = restorePluginConfig();
  const condition = config.conditions.find(isPluginConditionMet);
  if (!condition) {
    unmountAll();
    return event;
  }

  if (!shouldShowButtonForView(condition, event.viewId)) {
    unmountAll();
    return event;
  }

  const allowedRules = condition.allowedEntities
    .map((r) => ({ type: r.type, code: r.code.trim() }))
    .filter((r) => r.code.length > 0);
  const allowed = await isCurrentUserAllowedByRules(allowedRules);
  // 非同期権限判定中に画面遷移・別イベントが発生していた場合は破棄する
  if (seq !== renderSeq) {
    return event;
  }
  if (!allowed) {
    unmountAll();
    return event;
  }

  const headerSpace = kintone.app.getHeaderMenuSpaceElement();
  if (!headerSpace) {
    unmountAll();
    return event;
  }

  store.set(desktopContextAtom, {
    appId: String(event.appId),
    viewId: String(event.viewId),
    queryCondition: getQueryCondition() ?? null,
    condition,
  });

  // Top Layer <dialog> により、headerSpace 上の単一 Shadow Root で起動ボタンとモーダルを完結描画する
  const nextMount = renderShadowDesktop(<DesktopApp />, {
    container: headerSpace,
    key: `${PLUGIN_ID}-desktop`,
    styleSheets: [getDesktopStyleSheet()],
    inlineHost: true,
  });
  if (desktopMount && desktopMount !== nextMount) {
    desktopMount.unmount();
  }
  desktopMount = nextMount;

  return event;
});

manager.add(
  ['app.record.detail.show', 'app.record.create.show', 'app.record.edit.show'],
  (event) => {
    if (event.type.startsWith('mobile.')) {
      return event;
    }
    unmountAll();
    return event;
  }
);
