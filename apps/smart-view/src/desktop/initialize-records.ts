import {
  getAllRecordsWithId,
  getQuery,
  getYuruChara,
  type kintoneAPI,
} from '@konomi-app/kintone-utilities';
import { GUEST_SPACE_ID, isProd } from '@/lib/global';
import { getQuickSearchString, getRecordId } from '@/lib/kintone';
import { store } from '@/lib/store';
import { getRecordFieldCodeForViewField } from '@/lib/subtable';
import type { PluginCondition } from '@/schema/plugin-config';
import {
  beginRecordCacheWriteThrough,
  buildSmartViewConfigHash,
  CACHE_ENVELOPE_VERSION,
  type CacheEnvelope,
  fetchSyncWatermark,
  findUpdatedTimeFieldCode,
  getAppModifiedAt,
  getMaxUpdatedTime,
  isBaselineExpired,
  isRecordCachePersistenceAvailable,
  loadRecordCacheEnvelope,
  revalidateCache,
  saveRecordCacheEnvelope,
  shouldPersistUnchangedEnvelope,
  stopRecordCacheWriteThrough,
} from './cache-controller';
import { ensureFieldProperties } from './ensure-field-properties';
import { reconcileRevalidated } from './lib/reconcile-revalidated';
import { toViewError } from './lib/view-error';
import { yieldToMain } from './lib/yield-to-main';
import { cacheStaleAtom } from './states/cache';
import { currentAppIdAtom } from './states/kintone';
import { errorAtom, validJoinConditionsAtom } from './states/plugin';
import {
  allTableRowsAtom,
  areAllRecordsReadyAtom,
  recordsRevalidatingCountAtom,
} from './states/records';
import { loadingEndAtom, loadingStartAtom } from './states/ui';
import type { TableRow } from './static';

const getFetchFieldCodes = async (
  app: string,
  fieldCodes: string[],
  isCacheEnabled: boolean
): Promise<string[]> => {
  const properties = await ensureFieldProperties({
    appId: app,
    guestSpaceId: GUEST_SPACE_ID,
    isCacheEnabled,
  });
  return fieldCodes.map((fieldCode) => getRecordFieldCodeForViewField(properties, fieldCode));
};

/**
 * 保存するレコードを、一覧に表示している行に差し替える
 *
 * 取得・同期の間に行った編集・削除・新規追加は取得結果に含まれないことがあるため。
 * 最大更新日時・基準時刻はサーバーから取得した値のまま引き継ぐ(書き戻しと同じ理由)
 */
const withDisplayedRecords = (envelope: CacheEnvelope): CacheEnvelope => {
  const records = store.get(allTableRowsAtom).map((row) => row.record);
  return { ...envelope, count: records.length, records };
};

/** キャッシュから表示するとき、1度に変換する件数 */
export const CACHE_HYDRATION_CHUNK_SIZE = 2000;

/**
 * 最後に始めた一覧の初期化
 *
 * 取得・変換・同期を待つ間に別のビューの表示(初期化)が始まった場合、前の初期化は一覧や
 * 取得の完了状態・キャッシュの書き戻しへ書き込まずに終える。後から始まった初期化の結果を
 * 先に始まった初期化が遅れて上書きしないため、共有の状態に書き込む前の await の後で判定する
 */
let latestInitialization = 0;

/**
 * キャッシュのレコードを行に変換し、塊ごとに一覧へ追記する
 *
 * 全件をまとめて変換すると(検索用文字列の正規化のため5万件で数秒)その間画面が固まるため、
 * 塊の間でメインスレッドを空ける。
 *
 * 変換だけで作った行を返す。変換中に一覧の編集・削除・新規追加が無ければ一覧にもこの配列を
 * 設定し、変更があった場合は一覧と別の参照になる。
 * 変換中に別の初期化が始まった場合は追記をやめ、null を返す
 */
const hydrateCachedRows = async (params: {
  records: kintoneAPI.RecordData[];
  getTableRow: (record: kintoneAPI.RecordData) => TableRow;
  isSuperseded: () => boolean;
}): Promise<TableRow[] | null> => {
  const { records, getTableRow, isSuperseded } = params;
  const hydrated: TableRow[] = [];
  if (!records.length) {
    store.set(allTableRowsAtom, hydrated);
    return hydrated;
  }
  for (let start = 0; start < records.length; start += CACHE_HYDRATION_CHUNK_SIZE) {
    if (start > 0) {
      await yieldToMain();
      if (isSuperseded()) {
        return null;
      }
    }
    const tableRows = records.slice(start, start + CACHE_HYDRATION_CHUNK_SIZE).map(getTableRow);
    hydrated.push(...tableRows);
    const isLast = hydrated.length === records.length;
    if (start === 0) {
      // 前のビューの行は残さない
      store.set(allTableRowsAtom, isLast ? hydrated : tableRows);
      continue;
    }
    store.set(allTableRowsAtom, (prev) =>
      isLast && prev.length === start && prev.every((row, i) => row === hydrated[i])
        ? hydrated
        : [...prev, ...tableRows]
    );
  }
  return hydrated;
};

export const initializeRecords = async (condition: PluginCondition) => {
  const initialization = ++latestInitialization;
  const isSuperseded = () => initialization !== latestInitialization;
  try {
    store.set(loadingStartAtom);
    store.set(cacheStaleAtom, false);
    // 前のビューのwrite-through購読を必ず停止する。キャッシュが無効なビューへ遷移した場合や
    // 以降の処理で例外が発生した場合、beginRecordCacheWriteThroughが呼ばれず前の購読が
    // 生き残ると、このビューの更新が誤って前のビューのキャッシュへ書き戻されてしまう
    stopRecordCacheWriteThrough();
    const app = store.get(currentAppIdAtom);

    const {
      viewFields,
      extractedInputs,
      isCaseSensitive,
      isKatakanaSensitive,
      isHankakuKatakanaSensitive,
      isZenkakuEisujiSensitive,
      isHebonSensitive = false,
      isAllFieldsSearchEnabled = false,
      isViewFieldsControlEnabled = false,
      isRecordCacheEnabled = false,
    } = condition;

    const validJoinCondition = store.get(validJoinConditionsAtom);

    const query = (getQuery() || '').replace(/limit [0-9]+/g, '').replace(/offset [0-9]+/g, '');

    // キャッシュを利用する場合、差分同期にUPDATED_TIMEフィールドの値が必要なため、
    // フィールド制限モードであっても永続化が可能な間だけ先にフィールド定義を解決しておく
    const cachePersistable = isRecordCacheEnabled && isRecordCachePersistenceAvailable();
    // アプリ設定の変更でキャッシュを失効させるため、アプリの更新日時をconfigHashへ含める。
    // フィールド定義・フォームレイアウトのキャッシュ判定と同時に要求し、getAppを1回に集約する
    // (getAppModifiedAtは失敗時にnullを返し、rejectしない)
    const appModifiedAtPromise = cachePersistable
      ? getAppModifiedAt({ appId: app, guestSpaceId: GUEST_SPACE_ID })
      : Promise.resolve(null);
    const updatedFieldCode = cachePersistable
      ? findUpdatedTimeFieldCode(
          await ensureFieldProperties({
            appId: app,
            guestSpaceId: GUEST_SPACE_ID,
            isCacheEnabled: isRecordCacheEnabled,
          })
        )
      : null;
    const cacheEnabled = cachePersistable && updatedFieldCode !== null;

    // isAllFieldsSearchEnabledまたはisViewFieldsControlEnabledがtrueの場合、fieldsパラメータを指定しない（すべてのフィールドを取得）
    // falseの場合、表示フィールド・編集専用フィールド・検索フォームフィールド・結合キーフィールド(・キャッシュ利用時は更新日時フィールド)を取得
    const viewFieldCodes = viewFields
      .filter(({ fieldCode }) => !!fieldCode)
      .map(({ fieldCode }) => fieldCode);
    // 結合先アプリのフィールドを対象とする検索フォームは、そのフィールドを結合先アプリから
    // 取得する(validJoinConditionsAtom経由)ため、自アプリの取得対象からは除外する
    const extractedInputFieldCodes = extractedInputs
      .filter(({ fieldCode, joinConditionId }) => !!fieldCode && !joinConditionId)
      .map(({ fieldCode }) => fieldCode);
    const requestedFieldCodes = [
      ...viewFieldCodes,
      ...extractedInputFieldCodes,
      ...validJoinCondition.map((j) => j.srcKeyFieldCode),
    ];

    const fields: string[] | undefined =
      isAllFieldsSearchEnabled || isViewFieldsControlEnabled
        ? undefined
        : [
            '$id',
            ...new Set([
              ...(await getFetchFieldCodes(app, requestedFieldCodes, isRecordCacheEnabled)),
              ...(cacheEnabled && updatedFieldCode ? [updatedFieldCode] : []),
            ]),
          ];

    const getTableRow = (record: kintoneAPI.RecordData): TableRow => {
      const __quickSearch = getYuruChara(getQuickSearchString(record), {
        isCaseSensitive,
        isKatakanaSensitive,
        isHankakuKatakanaSensitive,
        isZenkakuEisujiSensitive,
        isHebonSensitive,
      });

      return { record, __quickSearch, joined: {} };
    };

    // アプリの更新日時を取得できなかった場合(一時的な通信エラー等)は、この表示に限りキャッシュを
    // 読みも書きもしない。更新日時の欠けたconfigHashで照合すると保存済みキャッシュが不一致として
    // 削除され、取得できるようになった次回の表示でも再び全件取得になってしまうため
    const appModifiedAt = cacheEnabled ? await appModifiedAtPromise : null;

    if (cacheEnabled && updatedFieldCode && appModifiedAt !== null) {
      const configHash = buildSmartViewConfigHash({
        appId: app,
        guestSpaceId: GUEST_SPACE_ID,
        queryCondition: query,
        fields,
        appModifiedAt,
      });

      const cached = await loadRecordCacheEnvelope({
        appId: app,
        conditionId: condition.id,
        expectedConfigHash: configHash,
      });
      if (isSuperseded()) {
        return;
      }

      // 全件取得から一定期間が経過したキャッシュ(旧形式を含む)は、差分同期では検知できない
      // 変化を回収するため使わずに全件取得し直す
      if (cached && !isBaselineExpired(cached)) {
        // キャッシュを即時反映し、UIを待たせずに表示する(SWR)。
        // 追記の途中は全件がそろっていないため、全件の取得の完了を待つ処理(既定ソートなど)が
        // 塊ごとに走らないよう、変換が終わるまで areAllRecordsReadyAtom を false にしておく
        store.set(areAllRecordsReadyAtom(app), false);
        const hydratedRows = await hydrateCachedRows({
          records: cached.records,
          getTableRow,
          isSuperseded,
        });
        if (!hydratedRows) {
          return;
        }
        store.set(areAllRecordsReadyAtom(app), true);
        store.set(recordsRevalidatingCountAtom, (count) => count + 1);

        try {
          const result = await revalidateCache({
            srcAppId: app,
            srcSpaceId: GUEST_SPACE_ID ?? null,
            isSrcAppGuestSpace: GUEST_SPACE_ID !== undefined,
            filterQuery: query,
            fields,
            updatedFieldCode,
            cached,
            configHash,
            syncStartedAt: Date.now(),
            debug: !isProd,
          });
          if (isSuperseded()) {
            return;
          }

          if (!result.needsFullRefetch) {
            // unchangedの場合、SWRハイドレート時点のcached.recordsと内容が同一のため、
            // atomの再設定を省略する
            // 変換中・同期中にもインライン編集・削除・新規追加は行えるため、同期結果はそれらの変更と
            // 重ね合わせる(hydratedRowsは変換だけで作った行のため、それらの変更を含まない)
            const hasLocalChanges = store.get(allTableRowsAtom) !== hydratedRows;
            if (!result.unchanged) {
              // mergeRecordsById(packages/idb-cache/src/sync.ts)は未変更レコードについて
              // cached.records と同一のオブジェクト参照を保持するため、既にTableRow化
              // 済みの行を再利用しgetYuruChara(検索用正規化)の全件再計算を避ける
              const prevRowByRecord = new Map(hydratedRows.map((row) => [row.record, row]));
              store.set(
                allTableRowsAtom,
                reconcileRevalidated({
                  base: hydratedRows,
                  current: store.get(allTableRowsAtom),
                  revalidated: result.records.map(
                    (record) => prevRowByRecord.get(record) ?? getTableRow(record)
                  ),
                  getId: (row) => getRecordId(row.record),
                })
              );
            }
            // 以降の変更を取りこぼさないよう、保存より先に書き戻しを開始する
            beginRecordCacheWriteThrough({
              appId: app,
              conditionId: condition.id,
              configHash,
              updatedFieldCode,
              syncState: result.envelope,
            });
            // unchangedでも、保存し直すことで次回から差分取得の起点をずらせるようになる場合
            // (一括更新後の境界レコードの再取得を止められる場合)だけ保存し直す。
            // 保存のたびに全件を書き込むため毎回は行わない
            if (
              !result.unchanged ||
              hasLocalChanges ||
              shouldPersistUnchangedEnvelope({ cached, next: result.envelope })
            ) {
              await saveRecordCacheEnvelope({
                appId: app,
                conditionId: condition.id,
                envelope: withDisplayedRecords(result.envelope),
              });
            }
            return;
          }
          !isProd && console.info('♻️ キャッシュに不整合を検知したため全件再取得します');
        } catch (error) {
          // 同期に失敗しても、ハイドレート済みのキャッシュはそのまま利用可能なため処理を継続する。
          // ただし鮮度が保証できないことをUIに示す。
          // write-throughは開始しない: 鮮度不明なスナップショットの上にインライン編集を
          // 重ねて保存するとTTLだけが延長されてしまう。編集自体はサーバーには保存済みのため、
          // 次回表示時のrevalidateCache(差分同期)で正しい状態に回収される
          !isProd && console.error('キャッシュの再検証に失敗しました', error);
          // 別のビューの表示が始まっていれば、そのビューの鮮度には関係しない
          if (!isSuperseded()) {
            store.set(cacheStaleAtom, true);
          }
          return;
        } finally {
          store.set(recordsRevalidatingCountAtom, (count) => count - 1);
        }
      }

      // キャッシュミス・不整合検知時は表示中の古いデータをクリアしてから全件取得する。
      // SWR表示のためtrueにしたareAllRecordsReadyAtomをfalseへ戻さないと、
      // 全件取得完了までソートを保留するガード(defaultSortedTableRowsAtom)が効かず、
      // チャンク追加のたびに全件ソートが走ってしまう
      store.set(areAllRecordsReadyAtom(app), false);
      store.set(allTableRowsAtom, []);

      // 全件取得を始める前に、同期開始時刻と基準時刻(サーバー上の最大更新日時)を確定させる。
      // 次回の差分取得はこの基準時刻を起点にするため、取得中に更新されたレコードも取りこぼさない
      // 基準時刻を取得できなかった場合も一覧は表示するが、キャッシュは保存しない
      // (基準時刻の無いキャッシュは取得中の更新を取りこぼし得るため)
      const syncStartedAt = Date.now();
      const syncWatermark = await fetchSyncWatermark({
        app,
        guestSpaceId: GUEST_SPACE_ID,
        filterQuery: query,
        updatedFieldCode,
        debug: !isProd,
      }).catch((error: unknown) => {
        !isProd && console.warn('基準時刻の取得に失敗したため、キャッシュを保存しません', error);
        return null;
      });
      // 結果を使わない全件の取得(多数の API 呼び出し)を始めない
      if (isSuperseded()) {
        return;
      }
      const records = await getAllRecordsWithId({
        app,
        condition: query,
        fields,
        // recordsは取得済み全件の累積のため、毎ステップ全件をmapし直すとO(n^2)になる。
        // incrementalの追記分のみ変換し、非キャッシュパスと同じO(n)の追記方式にする
        onStep: ({ incremental }) => {
          if (isSuperseded()) {
            return;
          }
          const tableRows = incremental.map<TableRow>(getTableRow);
          store.set(allTableRowsAtom, (prev) => [...prev, ...tableRows]);
        },
        guestSpaceId: GUEST_SPACE_ID,
        debug: !isProd,
      });
      if (isSuperseded()) {
        return;
      }

      store.set(areAllRecordsReadyAtom(app), true);

      if (syncWatermark === null) {
        return;
      }

      const envelope: CacheEnvelope = {
        version: CACHE_ENVELOPE_VERSION,
        savedAt: Date.now(),
        configHash,
        maxUpdatedTime: getMaxUpdatedTime(records, updatedFieldCode) ?? '',
        updatedFieldCode,
        syncStartedAt,
        baselineFetchedAt: syncStartedAt,
        syncWatermark,
        count: records.length,
        records,
      };
      beginRecordCacheWriteThrough({
        appId: app,
        conditionId: condition.id,
        configHash,
        updatedFieldCode,
        syncState: envelope,
      });
      // 取得中に行った編集・削除は取得結果に含まれないことがあるため、表示中の行を保存する
      await saveRecordCacheEnvelope({
        appId: app,
        conditionId: condition.id,
        envelope: withDisplayedRecords(envelope),
      });
      return;
    }

    // ここまでの await(フィールド定義・アプリの更新日時の取得)の間に別の初期化が始まっていれば、
    // その初期化の行をクリアせず、結果を使わない全件の取得も始めない
    if (isSuperseded()) {
      return;
    }
    // 前のビューの行(打ち切った変換の途中の行を含む)の後ろに追記しないよう、クリアしてから取得する
    store.set(areAllRecordsReadyAtom(app), false);
    store.set(allTableRowsAtom, []);

    await getAllRecordsWithId({
      app,
      condition: query,
      fields,
      onStep: ({ incremental }) => {
        if (isSuperseded()) {
          return;
        }
        const tableRows = incremental.map<TableRow>(getTableRow);
        store.set(allTableRowsAtom, (prev) => [...prev, ...tableRows]);
      },
      guestSpaceId: GUEST_SPACE_ID,
      debug: !isProd,
    });
    if (isSuperseded()) {
      return;
    }

    store.set(areAllRecordsReadyAtom(app), true);
  } catch (error: unknown) {
    // kintone REST APIは`Error`ではなくプレーンオブジェクトでrejectされるため、
    // エラーコードを含めて解釈し、原因ごとのフォールバックUIを表示できるようにする。
    // 別のビューの表示が始まっていれば、そのビューにエラーを表示しない(呼び出し元への通知は行う)
    if (!isSuperseded()) {
      store.set(errorAtom, toViewError(error));
    }
    throw error;
  } finally {
    store.set(loadingEndAtom);
  }
};
