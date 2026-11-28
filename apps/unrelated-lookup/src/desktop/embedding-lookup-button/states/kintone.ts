import {
  getApp,
  getCurrentRecord,
  getFieldValueAsString,
  getFormFields,
  getYuruChara,
  isMobile,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { atomFamily } from 'jotai-family';
import { isProd } from '@/lib/global';
import { pluginConditionAtom } from './plugin';

export const isMobileAtom = atom(isMobile());

export const srcAppAtom = atomFamily((conditionId: string) => {
  return atom(async (get) => {
    const condition = get(pluginConditionAtom(conditionId));

    const appProps = await getApp({
      id: condition.srcAppId,
      guestSpaceId: condition.isSrcAppGuestSpace ? (condition.srcSpaceId ?? undefined) : undefined,
      debug: !isProd,
    });

    return appProps;
  });
});

export const srcAppPropertiesAtom = atomFamily((conditionId: string) =>
  atom(async (get) => {
    const condition = get(pluginConditionAtom(conditionId));

    const { srcAppId, srcSpaceId, isSrcAppGuestSpace } = condition;

    const { properties } = await getFormFields({
      app: srcAppId,
      guestSpaceId: isSrcAppGuestSpace ? (srcSpaceId ?? undefined) : undefined,
      debug: !isProd,
    });

    return properties;
  })
);

export const currentRecordAtom = atom(getCurrentRecord()?.record);

/** 現在表示しているレコードの特定のフィールド情報を取得するAtom */
export const currentFieldAtom = atomFamily((_fieldCode: string) =>
  atom<kintoneAPI.Field | null>(null)
);

export const currentFieldYuruCharaAtom = atomFamily((fieldCode: string) =>
  atom((get) => {
    const field = get(currentFieldAtom(fieldCode));
    return field ? getYuruChara(getFieldValueAsString(field)) : '';
  })
);
