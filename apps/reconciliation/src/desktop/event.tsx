import { store } from '@repo/jotai';
import { mountShadowApp, type ShadowMount } from '@repo/shadow-dom';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { VIEW_ROOT_ID } from '@/lib/plugin';
import ReconciliationApp from './app';
import { getDesktopStyleSheets } from './shadow-styles';
import {
  currentAppIdAtom,
  currentConditionAtom,
  loadReconciliationDataAtom,
  pluginConditionsAtom,
  resetDashboardDataAtom,
  searchQueryAtom,
  showTolerancePanelAtom,
  statusFilterAtom,
  toleranceOverridesAtom,
} from './states';

let currentMount: ShadowMount | null = null;

const resolveMountContainer = (): HTMLElement | null => {
  const customViewElement = document.querySelector<HTMLElement>(
    '.gaia-app-indexview-customview-html, .gaia-mobile-app-customview'
  );
  if (!customViewElement?.isConnected) {
    return null;
  }
  return customViewElement.querySelector<HTMLElement>(`#${VIEW_ROOT_ID}`) ?? customViewElement;
};

const unmountCurrent = (): void => {
  if (!currentMount) {
    return;
  }
  try {
    currentMount.unmount();
  } catch (error) {
    console.error('[reconciliation] Failed to unmount Shadow Root:', error);
  } finally {
    currentMount = null;
  }
};

const mountDashboard = (container: HTMLElement): ShadowMount | null => {
  try {
    const mount = mountShadowApp({
      container,
      key: PLUGIN_ID,
      styleSheets: getDesktopStyleSheets(),
    });
    if (currentMount !== mount) {
      unmountCurrent();
      currentMount = mount;
    }
    return mount;
  } catch (error) {
    console.error('[reconciliation] Failed to mount Shadow Root:', error);
    return null;
  }
};

manager.add(['app.record.index.show'], async (event) => {
  const conditions = store.get(pluginConditionsAtom);
  const targetCondition = conditions.find(
    (condition) => condition.viewId !== '' && Number(condition.viewId) === event.viewId
  );

  if (!targetCondition) {
    unmountCurrent();
    return event;
  }

  const container = resolveMountContainer();
  if (!container) {
    console.error('[reconciliation] Custom view mount container not found');
    unmountCurrent();
    return event;
  }

  const mount = mountDashboard(container);
  if (!mount) {
    return event;
  }

  store.set(resetDashboardDataAtom);
  store.set(currentConditionAtom, targetCondition);
  store.set(currentAppIdAtom, event.appId);
  store.set(
    statusFilterAtom,
    targetCondition.defaultShowOnlyDiscrepancies ? 'discrepancies' : 'all'
  );
  store.set(searchQueryAtom, '');
  store.set(showTolerancePanelAtom, false);
  store.set(toleranceOverridesAtom, {});

  mount.render(<ReconciliationApp />);
  void store.set(loadReconciliationDataAtom);

  return event;
});

manager.add(
  ['app.record.detail.show', 'app.record.create.show', 'app.record.edit.show'],
  (event) => {
    unmountCurrent();
    return event;
  }
);
