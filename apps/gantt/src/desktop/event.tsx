import {
  getAllRecordsWithId,
  getFormFields,
  getQueryCondition,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { createRoot, type Root } from 'react-dom/client';
import { ganttDesktopEdition } from '#edition-desktop';
import { manager } from '@/lib/event-manager';
import { GUEST_SPACE_ID } from '@/lib/global';
import { getGanttRecordFieldCodes, VIEW_ROOT_ID } from '@/lib/plugin';
import GanttApp from './app';
import {
  applyGanttInlineCreateInitialValues,
  isGanttInlineCreatePage,
  postGanttInlineCreateSubmitSuccess,
} from './inline-create';
import {
  currentConditionAtom,
  ganttAppIdAtom,
  ganttFormFieldsAtom,
  ganttRecordsAtom,
  ganttScaleAtom,
  isRecordLoadedAtom,
  pluginConditionsAtom,
} from './public-state';

let cachedRoot: Root | null = null;

manager.add(['app.record.index.show'], async (event) => {
  const conditions = store.get(pluginConditionsAtom);

  const targetCondition = conditions.find((condition) => Number(condition.viewId) === event.viewId);

  if (!targetCondition) {
    return event;
  }

  store.set(currentConditionAtom, targetCondition);
  store.set(ganttScaleAtom, targetCondition.defaultScale);
  store.set(ganttAppIdAtom, event.appId);

  const rootElement =
    document.querySelector(`#${VIEW_ROOT_ID}`) ||
    document.querySelector('.gaia-app-indexview-customview-html') ||
    document.querySelector('.gaia-mobile-app-customview') ||
    document.querySelector('.contents-gaia');

  if (!rootElement) {
    console.error('[gantt] Root element not found');
    return event;
  }

  const root = cachedRoot || createRoot(rootElement);
  if (!cachedRoot) {
    cachedRoot = root;
  }

  const auth = await store.get(ganttDesktopEdition.authAtom);

  if (!auth.authorized) {
    root.render(
      <div style={{ padding: '20px', color: 'red' }}>
        {auth.errorMessage || 'Authentication failed'}
      </div>
    );
    return event;
  }

  root.render(<GanttApp />);

  try {
    const fields = getGanttRecordFieldCodes(targetCondition);

    const condition = getQueryCondition() ?? undefined;

    const onStep: Parameters<typeof getAllRecordsWithId>[0]['onStep'] = ({ incremental }) => {
      store.set(ganttRecordsAtom, (prev) => [...prev, ...incremental]);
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

    store.set(ganttFormFieldsAtom, Object.values(properties) as kintoneAPI.FieldProperty[]);
  } catch (error) {
    console.error('[gantt] Failed to fetch records:', error);
  } finally {
    store.set(isRecordLoadedAtom, true);
  }

  return event;
});

/**
 * iframe 内でレコード編集が保存またはキャンセルされた場合に、親ウィンドウへ通知する。
 * edit-record-dialog が付与する `gantt_inline_edit=1` クエリパラメータの有無で判定。
 */
const INLINE_EDIT_PARAM = 'gantt_inline_edit';

if (new URLSearchParams(location.search).has(INLINE_EDIT_PARAM)) {
  manager.add(['app.record.edit.submit.success'], (event) => {
    window.parent.postMessage({ type: 'gantt-edit-submit-success' }, location.origin);
    return event;
  });

  // キャンセル時は詳細画面に遷移するため、detail.show で検知して閉じる
  manager.add(['app.record.detail.show'], (event) => {
    window.parent.postMessage({ type: 'gantt-edit-cancelled' }, location.origin);
    return event;
  });
}

if (isGanttInlineCreatePage()) {
  manager.add(['app.record.create.show'], (event) => {
    return applyGanttInlineCreateInitialValues(event);
  });

  manager.add(['app.record.create.submit.success'], (event) => {
    postGanttInlineCreateSubmitSuccess();
    return event;
  });
}
