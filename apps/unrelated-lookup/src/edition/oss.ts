import { URL_BANNER } from '@repo/constants';
import type { LookupEdition } from './contract';

export const lookupEdition: LookupEdition = {
  id: 'oss',
  bannerUrl: URL_BANNER,
  defaultPaginationChunk: 20,
  features: {
    subtable: false,
    dynamicConditions: false,
    paginationChunkEditable: false,
  },
};
