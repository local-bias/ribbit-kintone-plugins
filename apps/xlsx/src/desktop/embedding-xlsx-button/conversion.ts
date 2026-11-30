import {
  getAllRecords,
  getAppId,
  getQuery,
  getQueryCondition,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { store } from '@repo/jotai';
import { writeFile } from 'xlsx-js-style';
import { GUEST_SPACE_ID } from '@/common/global';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  currentAppFormFieldsAtom,
  currentAppFormLayoutAtom,
  currentAppPropertyAtom,
  currentAppViewsAtom,
} from '../states/kintone';
import { buildFileName, buildWorkbook } from './workbook';

export type DownloadResult = { status: 'downloaded'; sheetCount: number } | { status: 'empty' };

/**
 * 受け取ったkintoneレコードを変換し、XLSX形式でダウンロードします
 */
export async function download(
  event: kintoneAPI.js.Event,
  condition: PluginCondition
): Promise<DownloadResult> {
  const appId = getAppId();

  if (!appId) {
    return { status: 'empty' };
  }

  const query = (condition.allRecords ? getQueryCondition() : getQuery()) || '';

  const targetRecords = await getAllRecords({
    app: appId,
    query,
    guestSpaceId: GUEST_SPACE_ID,
    debug: process.env.NODE_ENV === 'development',
  });

  if (!targetRecords.length) {
    return { status: 'empty' };
  }

  const [app, { views }, { properties }, { layout }] = await Promise.all([
    store.get(currentAppPropertyAtom),
    store.get(currentAppViewsAtom),
    store.get(currentAppFormFieldsAtom),
    store.get(currentAppFormLayoutAtom),
  ]);

  const now = new Date();
  const { workbook, sheetNames } = buildWorkbook({
    records: targetRecords,
    views,
    properties,
    layout,
    viewId: String(event.viewId),
    appName: app.name,
    appId,
    condition,
    now,
  });

  process.env.NODE_ENV === 'development' && console.log({ sheetNames, views });

  const fileName = buildFileName(
    condition.fileNameTemplate ?? '{appName}_{date}',
    app.name,
    appId,
    now
  );
  writeFile(workbook, `${fileName}.xlsx`);
  return { status: 'downloaded', sheetCount: sheetNames.length };
}
