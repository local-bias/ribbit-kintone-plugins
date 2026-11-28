import { getAppId, getRecord, getYuruChara, type kintoneAPI } from '@konomi-app/kintone-utilities';
import { atom } from '@repo/jotai';
import { smartViewDesktopEdition } from '#edition-desktop';
import { GUEST_SPACE_ID, isDev } from '@/lib/global';
import { getQuickSearchString, getRecordId } from '@/lib/kintone';
import type { TableRow } from '../static';
import { yuruCharaOptionsAtom } from './plugin';
import { allTableRowsAtom } from './records';

/**
 * iframeで新規レコード追加画面を開く際、フィールドの初期値として参照する元レコードのレコード番号
 *
 * 新規追加トーストの「連続登録」ボタン押下時に、直前に登録したレコードの値を引き継ぐために使用する。
 * 通常の新規登録時は null。
 */
export const createBaseRecordNumberAtom = atom<string | null>(null);

/**
 * iframeを用いた新規レコード追加ダイアログの開閉状態
 */
export const iframeCreateOpenAtom = atom(false);

/**
 * 新規レコード追加ダイアログを開く
 *
 * @param baseRecordNumber 連続登録時に値を引き継ぐ元レコードのレコード番号。通常の新規追加時は null。
 */
export const handleIframeCreateOpenAtom = atom(null, (_, set, baseRecordNumber: string | null) => {
  set(createBaseRecordNumberAtom, baseRecordNumber);
  set(iframeCreateOpenAtom, true);
});

/**
 * iframe新規追加ダイアログを閉じる
 *
 * 新規追加が成功している場合は、対象レコードを取得し一覧に追加する。
 * 一覧に反映できた新規レコードのIDを返却する（呼び出し側で連続登録ボタンの表示に使用）。
 */
export const handleIframeCreateCloseAtom = atom(
  null,
  async (get, set, params: { newRecordId?: string | null } = {}): Promise<string | null> => {
    set(iframeCreateOpenAtom, false);
    set(createBaseRecordNumberAtom, null);

    const newRecordId = params.newRecordId ?? null;
    if (!newRecordId) {
      return null;
    }

    try {
      const auth = await get(smartViewDesktopEdition.authAtom);
      if (!auth.authorized) {
        return null;
      }
      const appId = String(getAppId());
      const yuruCharaOptions = get(yuruCharaOptionsAtom);
      const fetched = await getRecord<kintoneAPI.RecordData>({
        app: appId,
        id: newRecordId,
        guestSpaceId: GUEST_SPACE_ID,
        debug: isDev,
      });

      const newRow: TableRow = {
        record: fetched,
        __quickSearch: getYuruChara(getQuickSearchString(fetched), yuruCharaOptions),
        joined: {},
      };

      // 重複防止: 既に同じIDの行が存在する場合はスキップ
      // 一覧の行は数万件になり得るため、immer の produce は使わない
      set(allTableRowsAtom, (current) =>
        current.some(({ record }) => getRecordId(record) === newRecordId)
          ? current
          : [newRow, ...current]
      );

      return newRecordId;
    } catch (error) {
      isDev && console.warn('新規レコードの取得に失敗しました', error);
      return null;
    }
  }
);
