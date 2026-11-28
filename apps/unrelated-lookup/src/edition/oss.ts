import type { LookupEdition } from './contract';

export const lookupEdition: LookupEdition = {
  id: 'oss',
  defaultPaginationChunk: 20,
  features: {
    subtable: false,
    dynamicConditions: false,
    paginationChunkEditable: false,
  },
};
