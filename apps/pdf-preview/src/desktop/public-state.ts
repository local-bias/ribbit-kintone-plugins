import { downloadFile, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { appFormFieldsAtom, appViewsAtom, currentAppIdAtom } from '@repo/jotai';
import { atom } from 'jotai';
import { atomFamily } from 'jotai-family';
import { entries } from 'remeda';
import { isPdfFileTarget, type PdfPreviewOpenParams } from '@/lib/files';
import { GUEST_SPACE_ID, isDev, LANGUAGE } from '@/lib/global';
import { isUsagePluginConditionMet, restorePluginConfig } from '@/lib/plugin';

export const pluginConfigAtom = atom(restorePluginConfig());
export const pluginConditionsAtom = atom((get) => get(pluginConfigAtom).conditions);
export const validPluginConditionsAtom = atom((get) =>
  get(pluginConditionsAtom).filter(isUsagePluginConditionMet)
);

export const currentAppFormFieldsAtom = atom((get) => {
  return get(appFormFieldsAtom({ app: get(currentAppIdAtom), guestSpaceId: GUEST_SPACE_ID }));
});

export const targetRecordAtom = atom<kintoneAPI.RecordData | null>(null);

export const fileFieldsAtom = atom<(kintoneAPI.field.File & { code: string })[]>((get) => {
  const record = get(targetRecordAtom);
  if (!record) {
    return [];
  }

  const fileFields = entries(record).filter(([, field]) => field.type === 'FILE') as [
    key: string,
    value: kintoneAPI.field.File,
  ][];

  return fileFields.map(([code, { type, value }]) => ({ code, type, value }));
});

// PDFファイルを1つ以上持つフィールド
export const fileFieldsWithPDFAtom = atom((get) => {
  const fields = get(fileFieldsAtom);
  const filter = (file: kintoneAPI.field.File['value'][number]) =>
    isPdfFileTarget({ fileName: file.name, contentType: file.contentType });
  return fields
    .filter((field) => field.value.some(filter))
    .map((field) => ({ code: field.code, type: field.type, value: field.value.filter(filter) }));
});

export const previewFileKeyAtom = atom<string | null>(null);
export const previewFileNameAtom = atom<string | null>(null);

const fileAtom = atomFamily((fileKey: string) =>
  atom(async () => {
    return downloadFile({ fileKey, guestSpaceId: GUEST_SPACE_ID, debug: isDev });
  })
);

export const previewFileAtom = atom(async (get) => {
  const fileKey = get(previewFileKeyAtom);
  if (!fileKey) {
    return null;
  }
  return get(fileAtom(fileKey));
});

export const showDrawerAtom = atom(false);
export const handleDrawerOpenAtom = atom(null, (_, set, params: PdfPreviewOpenParams) => {
  set(previewFileKeyAtom, params.fileKey);
  set(previewFileNameAtom, params.fileName ?? null);
  set(showDrawerAtom, true);
});
export const handleDrawerCloseAtom = atom(null, (_, set) => {
  set(showDrawerAtom, false);
  set(previewFileKeyAtom, null);
  set(previewFileNameAtom, null);
});

// 一覧で動作する際に必要となるアプリ情報
export const currentAppViewsAtom = atom((get) => {
  const appId = get(currentAppIdAtom);
  return get(appViewsAtom({ app: appId, lang: LANGUAGE as 'ja', preview: false }));
});

export const currentViewIdAtom = atom<string | null>(null);

export const currentViewAtom = atom(async (get) => {
  const viewId = get(currentViewIdAtom);
  if (!viewId) {
    return null;
  }
  const views = await get(currentAppViewsAtom);
  return views.find((view) => view.id === viewId) ?? null;
});
