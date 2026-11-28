import { downloadFile, getAppId, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { atomFamily } from 'jotai-family';
import { GUEST_SPACE_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { AppFormLayout, LookupProperty } from '@/lib/kintone';
import { getSubtableFieldInfoMap } from '@/lib/subtable';
import { resolvedEditorColumnsAtom, resolvedTableColumnsAtom } from './plugin';

export const currentAppIdAtom = atom(() => {
  const appId = getAppId();
  if (!appId) {
    throw new Error(t('desktop.error.appInfoRetrievalFailedError'));
  }
  return String(appId);
});

export const fieldPropertiesAtom = atomFamily((_appId: string) =>
  atom<kintoneAPI.FieldProperties>({})
);

export const subtableFieldInfoMapAtom = atomFamily((_appId: string) =>
  atom((get) => getSubtableFieldInfoMap(get(fieldPropertiesAtom(_appId))))
);

export const appFormPropertyAtom = atomFamily(
  (params: { appId: string; fieldCode: string }) =>
    atom<kintoneAPI.FieldProperty | null>((get) => {
      const formFields = get(fieldPropertiesAtom(params.appId));
      const field = formFields[params.fieldCode];
      return field ?? null;
    }),
  (a, b) => a.appId === b.appId && a.fieldCode === b.fieldCode
);

/**
 * 現在のアプリのフィールドプロパティを取得するatom
 *
 * 🚧 マイグレーションにあたり、暫定的にこのatomを参照している可能性があります
 */
export const currentAppFieldPropertiesAtom = atom((get) => {
  const appId = get(currentAppIdAtom);
  const properties = get(fieldPropertiesAtom(appId));
  return properties;
});

export const appFormLayoutAtom = atom<AppFormLayout>([]);

/**
 * viewFieldのIDを受け取り、そのフィールドのプロパティを返す
 */
export const tableColumnFieldPropertyAtom = atomFamily((columnId: string) =>
  atom<Promise<kintoneAPI.FieldProperty | null>>(async (get) => {
    const tableColumns = get(resolvedTableColumnsAtom);
    const editorColumns = get(resolvedEditorColumnsAtom);
    const column =
      tableColumns.find((v) => v.id === columnId) ?? editorColumns.find((v) => v.id === columnId);
    if (!column) {
      return null;
    }
    if (column.subtableField) {
      return column.subtableField.property;
    }
    const appProperties = get(fieldPropertiesAtom(column.appId));
    const property = appProperties[column.fieldCode];
    return property ?? null;
  })
);

export const lookupCopyFieldCodesAtom = atom<string[]>((get) => {
  const properties = get(currentAppFieldPropertiesAtom);

  const textOrNumberFields = Object.entries(properties).filter(([, property]) =>
    ['SINGLE_LINE_TEXT', 'NUMBER'].includes(property.type)
  );

  const lookupFields = textOrNumberFields
    .filter(([, property]) => {
      //@ts-expect-error
      return !!property.lookup;
    })
    .map<LookupProperty>(([, property]) => property as unknown as LookupProperty);

  return lookupFields.flatMap((field) =>
    (field.lookup?.fieldMappings ?? []).map(({ field }) => field)
  );
});

export const propertiesReadyAtom = atom(false);
export const formLayoutReadyAtom = atom(false);

/** 保持する画像の URL の上限。ページをめくるたびに取得した画像のメモリが増え続けないようにする */
export const MAX_FILE_URLS = 300;

/**
 * 作成した URL を、<img>に使われる前に解放しないための猶予
 *
 * URL を作ってから<img>が表示される(表示中として記録される)までには、Suspense の再表示などの
 * 間がある。一度に多くの画像が画面に入った場合に、その間に作られた他の URL の分で解放されないようにする
 */
export const FILE_URL_PENDING_GRACE_MS = 5000;

/**
 * 作成した画像の URL(ファイルキー => URL と作成時刻)。挿入順が古い順になる
 *
 * 作成時刻は、時計の調整の影響を受けない performance.now() で記録する
 */
const createdFileUrls = new Map<string, { url: string; createdAt: number }>();

/** 表示中の<img>が URL を使っていることを記録した数(ファイルキー => 数) */
const fileUrlUsages = new Map<string, number>();

/**
 * 上限を超えた分の URL を、表示中のもの・作成した直後のものを除いて古いものから解放する
 *
 * 解放したファイルは atomFamily からも外し、次に表示するときは取得し直す
 */
const releaseExcessFileUrls = () => {
  const now = performance.now();
  for (const [fileKey, { url, createdAt }] of createdFileUrls) {
    if (createdFileUrls.size <= MAX_FILE_URLS) {
      break;
    }
    if (fileUrlUsages.has(fileKey) || now - createdAt < FILE_URL_PENDING_GRACE_MS) {
      continue;
    }
    createdFileUrls.delete(fileKey);
    fileUrlAtom.remove(fileKey);
    URL.revokeObjectURL(url);
  }
};

/**
 * 表示中の<img>が URL を使っていることを記録し、使い終わったときに呼ぶ関数を返す
 *
 * 表示中の URL を解放すると、その<img>が描画し直されたときに画像を取得し直すことになるため
 */
export const retainFileUrl = (fileKey: string): (() => void) => {
  fileUrlUsages.set(fileKey, (fileUrlUsages.get(fileKey) ?? 0) + 1);
  return () => {
    const count = (fileUrlUsages.get(fileKey) ?? 1) - 1;
    if (count > 0) {
      fileUrlUsages.set(fileKey, count);
      return;
    }
    fileUrlUsages.delete(fileKey);
    releaseExcessFileUrls();
  };
};

export const fileUrlAtom = atomFamily((fileKey: string) =>
  atom<Promise<string | null>>(async () => {
    const blob = await downloadFile({
      fileKey,
      guestSpaceId: GUEST_SPACE_ID,
    });
    if (!blob) {
      return null;
    }
    const url = URL.createObjectURL(blob);
    createdFileUrls.set(fileKey, { url, createdAt: performance.now() });
    releaseExcessFileUrls();
    return url;
  })
);
