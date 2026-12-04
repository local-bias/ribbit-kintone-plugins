import {
  getFieldElement,
  getQuery,
  getRecords,
  isMobile,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { currentAppIdAtom, store } from '@repo/jotai';
import { ComponentManager } from '@repo/kintone-react';
import { entries } from 'remeda';
import config from '@/../plugin.config.mjs';
import { manager } from '@/lib/event-manager';
import { isZipFileTarget } from '@/lib/files';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { createPreviewButton, registerZipPreviewIntegration } from './actions';
import App from './components';
import { fileFieldsWithZipAtom, targetRecordAtom } from './public-state';

const ROOT_COMPONENT_ID = `🐸${config.id}-root`;

const componentManager = ComponentManager.getInstance();
componentManager.debug = isDev;

let mountedRootElement: Element | null = null;

/**
 * プレビュードロワーのルートコンポーネントをマウントします。
 * `document.body` が未構築の場合は `DOMContentLoaded` 完了後にマウントし、
 * DOM から切り離された場合は再接続します。
 */
function ensureDrawerMounted(): void {
  if (mountedRootElement?.isConnected && componentManager.hasComponent(ROOT_COMPONENT_ID)) {
    return;
  }
  if (!document.body) {
    return;
  }
  componentManager.renderComponent({
    id: ROOT_COMPONENT_ID,
    component: <App />,
    parentElement: document.body,
    onRootElementReady: (element) => {
      mountedRootElement = element;
    },
  });
}

if (document.body) {
  ensureDrawerMounted();
} else {
  document.addEventListener('DOMContentLoaded', ensureDrawerMounted, { once: true });
}

const previewIntegration = registerZipPreviewIntegration({
  onBeforeOpen: ensureDrawerMounted,
});

manager.add(['app.record.index.show'], async (event) => {
  const { records } = await getRecords({
    app: store.get(currentAppIdAtom),
    query: getQuery() ?? '',
    guestSpaceId: GUEST_SPACE_ID,
    debug: isDev,
  });

  const table =
    document.querySelector('table.recordlist-gaia') ??
    document.querySelector('table.gaia-mobile-v2-app-index-recordlist-table');

  const tableRows = Array.from(table?.querySelectorAll('tbody tr') ?? []);

  tableRows.forEach((row, index) => {
    const record = records[index];
    if (!record) return;

    const fileFields = (
      entries(record).filter(([, field]) => field.type === 'FILE') as [
        key: string,
        value: kintoneAPI.field.File,
      ][]
    ).map(([code, { type, value }]) => ({ code, type, value }));

    const filter = (file: kintoneAPI.field.File['value'][number]) =>
      isZipFileTarget({ fileName: file.name, contentType: file.contentType });

    const zipFields = fileFields
      .filter((field) => field.value.some(filter))
      .map((field) => ({ code: field.code, type: field.type, value: field.value.filter(filter) }));

    for (const field of zipFields) {
      const listItems = Array.from(row.querySelectorAll('li'));

      for (const listItem of listItems) {
        const anchorElement = listItem.querySelector('a');
        const anchorText = anchorElement?.textContent;
        if (!anchorText) continue;

        const targetFile = field.value.find((file) => file.name === anchorText);
        if (!targetFile) continue;

        listItem.append(
          createPreviewButton(
            {
              fileKey: targetFile.fileKey,
              fileName: targetFile.name,
              contentType: targetFile.contentType,
            },
            previewIntegration.api.open
          )
        );
      }
    }
  });

  return event;
});

manager.add(['app.record.detail.show', 'app.record.edit.show'], async (event) => {
  store.set(targetRecordAtom, event.record);

  for (const field of store.get(fileFieldsWithZipAtom)) {
    const fieldElement = getFieldElement(field.code);
    if (!fieldElement) continue;
    if (!isMobile()) {
      const listItems = Array.from(fieldElement?.querySelectorAll('li'));

      for (const listItem of listItems) {
        const anchorElement = listItem.querySelector('a');
        const anchorText = anchorElement?.textContent;
        if (!anchorText) continue;

        const targetFile = field.value.find((file) => file.name === anchorText);
        if (!targetFile) continue;

        listItem.append(
          createPreviewButton(
            {
              fileKey: targetFile.fileKey,
              fileName: targetFile.name,
              contentType: targetFile.contentType,
            },
            previewIntegration.api.open
          )
        );
      }
    } else {
      const anchorElements = Array.from(fieldElement?.querySelectorAll('a'));

      for (const anchorElement of anchorElements) {
        const anchorText = anchorElement.textContent;
        if (!anchorText) continue;

        const targetFile = field.value.find((file) => file.name === anchorText);
        if (!targetFile) continue;

        anchorElement.append(
          createPreviewButton(
            {
              fileKey: targetFile.fileKey,
              fileName: targetFile.name,
              contentType: targetFile.contentType,
            },
            previewIntegration.api.open
          )
        );
      }
    }
  }

  return event;
});
