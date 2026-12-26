import {
  getAllRecordsWithId,
  getAppStatus,
  getFormFields,
  getQueryCondition,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { Alert } from '@repo/design-system';
import { lazyStyleSheet, mountShadowRoot, type ShadowRootMount } from '@repo/design-system/shadow';
import { store } from '@repo/jotai';
import { kanbanEdition } from '#edition';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID, PLUGIN_ID } from '@/lib/global';
import { getConditionFieldCodes, VIEW_ROOT_ID } from '@/lib/plugin';
import desktopCss from '@/styles/desktop-shadow.css?inline';
import KanbanApp from './app';
import {
  applyKanbanInlineCreateInitialValues,
  isKanbanInlineCreatePage,
  postKanbanInlineCreateSubmitSuccess,
} from './inline-create';
import { collapsedLanesState, maximizedState } from './lib/view-state';
import {
  collapsedLaneKeysAtom,
  currentConditionAtom,
  isMaximizedAtom,
  isRecordLoadedAtom,
  kanbanAppIdAtom,
  kanbanAppStatusAtom,
  kanbanFormFieldsAtom,
  kanbanQueryConditionAtom,
  kanbanRecordsAtom,
  pluginConditionsAtom,
} from './public-state';

const getDesktopStyleSheet = lazyStyleSheet(desktopCss);

let currentMount: ShadowRootMount | null = null;

/**
 * Shadow Root のホスト要素を追加する先を探す。
 * カスタムビューの HTML にルート要素（設定画面が自動で書き込む）があればその中、なければカスタムビューの直下に置く。
 */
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
    console.error('[kanban] Failed to unmount stale React root:', error);
  } finally {
    currentMount = null;
  }
};

/** カンバンボードの Shadow Root を返す。何度呼んでも、同じマウント先なら同じものを返す */
const mountKanban = (container: HTMLElement): ShadowRootMount | null => {
  try {
    const mount = mountShadowRoot({
      container,
      key: PLUGIN_ID,
      surface: 'desktop',
      styleSheets: [getDesktopStyleSheet()],
    });
    if (currentMount !== mount) {
      unmountCurrent();
      currentMount = mount;
    }
    return mount;
  } catch (error) {
    console.error('[kanban] Failed to mount the shadow root:', error);
    return null;
  }
};

manager.add(['app.record.index.show'], async (event) => {
  const conditions = store.get(pluginConditionsAtom);

  const targetCondition = conditions.find((condition) => Number(condition.viewId) === event.viewId);

  if (!targetCondition) {
    unmountCurrent();
    return event;
  }

  store.set(currentConditionAtom, targetCondition);
  store.set(isRecordLoadedAtom, false);
  store.set(kanbanRecordsAtom, []);
  store.set(kanbanQueryConditionAtom, undefined);
  store.set(kanbanAppIdAtom, event.appId);
  store.set(kanbanAppStatusAtom, null);
  const viewKey = { appId: event.appId, viewId: targetCondition.viewId };
  store.set(collapsedLaneKeysAtom, collapsedLanesState.load(viewKey));
  store.set(isMaximizedAtom, maximizedState.load(viewKey));

  const container = resolveMountContainer();

  if (!container) {
    console.error('[kanban] Root element not found');
    unmountCurrent();
    return event;
  }

  const mount = mountKanban(container);
  if (!mount) {
    return event;
  }

  const auth = await store.get(kanbanEdition.authAtom);

  // 認証を待つ間に別の画面へ移って片付けられていた場合、render は何もしない
  if (!auth.authorized) {
    mount.render(
      <div className='p-5'>
        <Alert tone='destructive'>{auth.errorMessage || 'Authentication failed'}</Alert>
      </div>
    );
    return event;
  }

  mount.render(<KanbanApp />);

  try {
    const fields = getConditionFieldCodes(targetCondition);

    const condition = getQueryCondition() ?? undefined;
    store.set(kanbanQueryConditionAtom, condition);

    const onStep: Parameters<typeof getAllRecordsWithId>[0]['onStep'] = ({ incremental }) => {
      store.set(kanbanRecordsAtom, (prev) => [...prev, ...incremental]);
    };

    const [, { properties }] = await Promise.all([
      getAllRecordsWithId({
        app: event.appId,
        condition,
        fields: ['$id', ...fields],
        guestSpaceId: GUEST_SPACE_ID,
        onStep,
        debug: false,
      }),
      getFormFields({
        app: event.appId,
        guestSpaceId: GUEST_SPACE_ID,
        debug: false,
      }),
    ]);

    const formFields = Object.values(properties) as kintoneAPI.FieldProperty[];
    store.set(kanbanFormFieldsAtom, formFields);

    // カラムにプロセス管理のステータスを使う場合のみ、遷移アクションを解決するために設定を取得する
    const usesProcessStatus = [
      targetCondition.statusFieldCode,
      targetCondition.columnGroupFieldCode,
    ].some(
      (fieldCode) =>
        !!fieldCode && formFields.find((field) => field.code === fieldCode)?.type === 'STATUS'
    );

    if (usesProcessStatus) {
      try {
        const appStatus = await getAppStatus({
          app: event.appId,
          guestSpaceId: GUEST_SPACE_ID,
          debug: false,
        });
        store.set(kanbanAppStatusAtom, appStatus);
      } catch (error) {
        console.error('[kanban] Failed to fetch process management settings:', error);
      }
    }
  } catch (error) {
    console.error('[kanban] Failed to fetch records:', error);
  } finally {
    store.set(isRecordLoadedAtom, true);
  }

  return event;
});

manager.add(
  ['app.record.detail.show', 'app.record.create.show', 'app.record.edit.show'],
  (event) => {
    unmountCurrent();
    return event;
  }
);

/** iframe 内でレコード編集が保存またはキャンセルされた場合に通知 */
const INLINE_EDIT_PARAM = 'kanban_inline_edit';

if (new URLSearchParams(location.search).has(INLINE_EDIT_PARAM)) {
  manager.add(['app.record.edit.submit.success'], (event) => {
    window.parent.postMessage({ type: 'kanban-edit-submit-success' }, location.origin);
    return event;
  });

  manager.add(['app.record.detail.show'], (event) => {
    window.parent.postMessage({ type: 'kanban-edit-cancelled' }, location.origin);
    return event;
  });
}

if (isKanbanInlineCreatePage()) {
  manager.add(['app.record.create.show'], (event) => {
    return applyKanbanInlineCreateInitialValues(event);
  });

  manager.add(['app.record.create.submit.success'], (event) => {
    postKanbanInlineCreateSubmitSuccess();
    return event;
  });
}
