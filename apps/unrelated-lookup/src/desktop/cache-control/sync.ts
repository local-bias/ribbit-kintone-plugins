import {
  findUpdatedTimeFieldCode,
  getMaxUpdatedTime,
  hasVolatileQueryFunction,
  joinQueryConditions,
  mergeRecordsById,
  type RevalidateCacheResult,
  revalidateCache as revalidateCacheBase,
  stripTrailingOrderBy,
} from '@repo/idb-cache';
import { isProd } from '@/lib/global';
import type { CacheEnvelope } from './persistent-cache';

export type { RevalidateCacheResult };
export {
  findUpdatedTimeFieldCode,
  getMaxUpdatedTime,
  hasVolatileQueryFunction,
  joinQueryConditions,
  mergeRecordsById,
  stripTrailingOrderBy,
};

type RevalidateCacheParams = {
  srcAppId: string;
  srcSpaceId: string | null;
  isSrcAppGuestSpace: boolean;
  filterQuery: string;
  fields: string[];
  updatedFieldCode: string;
  cached: CacheEnvelope;
  configHash: string;
};

export const revalidateCache = (params: RevalidateCacheParams): Promise<RevalidateCacheResult> =>
  revalidateCacheBase({ ...params, debug: !isProd });
