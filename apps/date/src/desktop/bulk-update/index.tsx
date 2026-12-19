import {
  getCybozuUserGroups,
  getCybozuUserOrganizations,
  getHeaderSpace,
} from '@konomi-app/kintone-utilities';
import {
  lazyStyleSheet,
  renderShadowDesktop,
  type ShadowRootMount,
} from '@repo/design-system/shadow';
import { store } from '@repo/jotai';
import { manager } from '@/lib/event-manager';
import { PLUGIN_ID } from '@/lib/global';
import { restorePluginConfig } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import desktopShadowCss from '@/styles/desktop-shadow.css?inline';
import BulkUpdateApp from './button';
import {
  bulkUpdateModalAtom,
  resetBulkUpdateOperation,
  visibleBulkUpdateConditionsAtom,
} from './state';

const getDesktopStyleSheet = lazyStyleSheet(desktopShadowCss);

let desktopMount: ShadowRootMount | null = null;
let renderSeq = 0;

const unmountBulkUpdate = (): void => {
  renderSeq++;
  resetBulkUpdateOperation();
  store.set(bulkUpdateModalAtom, { status: 'idle' });
  store.set(visibleBulkUpdateConditionsAtom, []);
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
  const seq = ++renderSeq;
  // ビュー切替・検索条件変更・ページ切替時に前回のモーダル状態と進行中取得を確実にリセットする
  resetBulkUpdateOperation();
  store.set(bulkUpdateModalAtom, { status: 'idle' });

  const { config: storage } = restorePluginConfig();
  const headerElement = getHeaderSpace(event.type);

  if (!headerElement) {
    console.warn('ヘッダー要素が見つかりませんでした。');
    unmountBulkUpdate();
    return event;
  }

  const candidateConditions = storage.conditions.filter(
    (condition) => condition.isBulkUpdateButtonVisible
  );
  if (candidateConditions.length === 0) {
    unmountBulkUpdate();
    return event;
  }

  const needsGroupCheck = candidateConditions.some(
    (c) =>
      c.isBulkUpdateButtonVisibleForSpecificEntities &&
      c.visibleFor.some((entity) => entity.type === 'group')
  );
  const needsOrgCheck = candidateConditions.some(
    (c) =>
      c.isBulkUpdateButtonVisibleForSpecificEntities &&
      c.visibleFor.some((entity) => entity.type === 'organization')
  );
  const needsEntityCheck = candidateConditions.some(
    (c) => c.isBulkUpdateButtonVisibleForSpecificEntities
  );

  const userCode = needsEntityCheck ? kintone.getLoginUser().code : '';
  let groups: Awaited<ReturnType<typeof getCybozuUserGroups>>['groups'] = [];
  if (needsGroupCheck) {
    try {
      ({ groups } = await getCybozuUserGroups(userCode));
    } catch (error) {
      console.warn('ユーザーの所属グループ取得に失敗しました。', error);
    }
  }
  let organizations: Awaited<ReturnType<typeof getCybozuUserOrganizations>>['organizations'] = [];
  if (needsOrgCheck) {
    try {
      ({ organizations } = await getCybozuUserOrganizations(userCode));
    } catch (error) {
      console.warn('ユーザーの所属組織取得に失敗しました。', error);
    }
  }

  if (seq !== renderSeq) {
    return event;
  }

  const visibleConditions: PluginCondition[] = [];
  for (const condition of candidateConditions) {
    if (!condition.isBulkUpdateButtonVisibleForSpecificEntities) {
      visibleConditions.push(condition);
      continue;
    }

    const isButtonVisible = condition.visibleFor.some((entity) => {
      switch (entity.type) {
        case 'user':
          return entity.code === userCode;
        case 'group':
          return groups.some((group) => group.code === entity.code);
        case 'organization':
          return organizations.some((organization) => organization.code === entity.code);
        default:
          return false;
      }
    });
    if (isButtonVisible) {
      visibleConditions.push(condition);
    }
  }

  if (visibleConditions.length === 0) {
    unmountBulkUpdate();
    return event;
  }

  store.set(visibleBulkUpdateConditionsAtom, visibleConditions);

  const nextMount = renderShadowDesktop(<BulkUpdateApp />, {
    container: headerElement,
    key: `${PLUGIN_ID}-bulk-update`,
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
    unmountBulkUpdate();
    return event;
  }
);
