import { getAllRecordsWithId } from '@konomi-app/kintone-utilities';
import type { Setter } from '@repo/jotai';
import { observe } from 'jotai-effect';
import { manager } from '@/lib/event-manager';
import { isProd } from '@/lib/global';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { getLookupSrcFields } from '../embedding-lookup-button/action';
import {
  alreadyCacheAtom,
  cacheErrorAtom,
  cacheStaleAtom,
  isRecordCacheEnabledAtom,
} from '../embedding-lookup-button/states';
import { srcAllRawRecordsAtom } from '../embedding-lookup-button/states/records';
import { failSoftModeAtom, isCacheStartedAtom, validPluginConditionsAtom } from '../states';
import {
  resolveUpdatedFieldCode,
  scheduleExpiredFormPropertiesCleanup,
} from './form-properties-cache';
import {
  buildConfigHash,
  CACHE_ENVELOPE_VERSION,
  isPersistenceAvailable,
  loadCacheEnvelope,
  saveCacheEnvelope,
  scheduleExpiredCacheCleanup,
} from './persistent-cache';
import { getMaxUpdatedTime, revalidateCache } from './sync';

manager.add(
  ['app.record.create.show', 'app.record.edit.show', 'app.record.detail.show'],
  async (event) => {
    observe((get, set: Setter) => {
      const filter = (condition: PluginCondition) => {
        const hasCacheStarted = !get(isCacheStartedAtom(condition.id));
        const isCacheEnabled = get(isRecordCacheEnabledAtom(condition.id));
        !isProd && console.log({ id: condition.id, hasCacheStarted, isCacheEnabled });
        return hasCacheStarted && isCacheEnabled;
      };
      const conditions = get(validPluginConditionsAtom).filter(filter);
      !isProd && console.info(`✨ creating cache for ${conditions.length} conditions`);

      const createCache = async (condition: PluginCondition) => {
        const {
          id,
          srcAppId,
          srcSpaceId,
          isSrcAppGuestSpace,
          filterQuery = '',
          isFailSoftEnabled,
          enablesPersistentCache,
        } = condition;

        try {
          set(isCacheStartedAtom(id), true);

          const baseFields = getLookupSrcFields(condition);
          const guestSpaceId = isSrcAppGuestSpace ? (srcSpaceId ?? undefined) : undefined;
          // enablesPersistentCacheが無効、または永続化自体が無効な場合は、
          // フィールド定義解決の呼び出し自体を省略する
          const updatedFieldCode =
            enablesPersistentCache && isPersistenceAvailable()
              ? await resolveUpdatedFieldCode({ srcAppId, guestSpaceId })
              : null;
          const persistable =
            enablesPersistentCache && isPersistenceAvailable() && updatedFieldCode !== null;
          const fields = persistable ? [...new Set([...baseFields, updatedFieldCode])] : baseFields;
          const configHash = persistable
            ? buildConfigHash({ srcAppId, srcSpaceId, isSrcAppGuestSpace, filterQuery, fields })
            : '';

          if (persistable) {
            const cached = await loadCacheEnvelope({
              conditionId: id,
              expectedConfigHash: configHash,
            });

            if (cached) {
              // キャッシュを即時反映し、UIを待たせずに表示する(SWR)
              set(srcAllRawRecordsAtom(id), cached.records);
              set(alreadyCacheAtom(id), true);

              try {
                const result = await revalidateCache({
                  srcAppId,
                  srcSpaceId,
                  isSrcAppGuestSpace,
                  filterQuery,
                  fields,
                  updatedFieldCode,
                  cached,
                  configHash,
                });

                if (!result.needsFullRefetch) {
                  // unchangedの場合、SWRハイドレート時点のcached.recordsと内容が同一のため、
                  // atomの再設定・エンベロープの再保存を省略する
                  if (!result.unchanged) {
                    set(srcAllRawRecordsAtom(id), result.records);
                    await saveCacheEnvelope({ conditionId: id, envelope: result.envelope });
                  }
                  return;
                }
                !isProd &&
                  console.info(`♻️ キャッシュに不整合を検知したため全件再取得します: ${id}`);
              } catch (error) {
                // 同期に失敗しても、ハイドレート済みのキャッシュはそのまま利用可能なため処理を継続する。
                // ただし鮮度が保証できないことをUIに示す
                set(cacheStaleAtom(id), true);
                !isProd && console.error('キャッシュの再検証に失敗しました', error);
                return;
              }
            }
          }

          const records = await getAllRecordsWithId({
            app: srcAppId,
            condition: filterQuery,
            fields,
            guestSpaceId,
            debug: !isProd,
            onStep: ({ records }) => {
              set(srcAllRawRecordsAtom(id), records);
            },
          });
          set(alreadyCacheAtom(id), true);

          if (persistable) {
            await saveCacheEnvelope({
              conditionId: id,
              envelope: {
                version: CACHE_ENVELOPE_VERSION,
                savedAt: Date.now(),
                configHash,
                maxUpdatedTime: getMaxUpdatedTime(records, updatedFieldCode) ?? '',
                updatedFieldCode,
                count: records.length,
                records,
              },
            });
          }
        } catch (error) {
          if (isFailSoftEnabled) {
            try {
              !isProd && console.info(`🔥 fail soft mode enabled for ${id}`);
              set(failSoftModeAtom(id), true);
              const fields = getLookupSrcFields(condition);
              const records = await getAllRecordsWithId({
                app: srcAppId,
                fields,
                guestSpaceId: isSrcAppGuestSpace ? (srcSpaceId ?? undefined) : undefined,
                debug: !isProd,
              });
              set(srcAllRawRecordsAtom(id), records);
              set(alreadyCacheAtom(id), true);
              return;
            } catch (error) {
              set(failSoftModeAtom(id), false);
              !isProd && console.error(error);
            }
          }

          !isProd && console.error(error);
          if (error instanceof Error) {
            set(cacheErrorAtom(id), error.message);
          } else if (
            error instanceof Object &&
            'message' in error &&
            typeof error.message === 'string'
          ) {
            set(cacheErrorAtom(id), error.message);
          } else if (typeof error === 'string') {
            set(cacheErrorAtom(id), error);
          } else {
            set(cacheErrorAtom(id), '不明なエラーが発生しました');
          }
        }
      };

      Promise.all(conditions.map(createCache)).then(() => {
        !isProd && console.log('✨ src cache created');
        scheduleExpiredCacheCleanup();
        scheduleExpiredFormPropertiesCleanup();
      });
    }, store);
    return event;
  }
);
