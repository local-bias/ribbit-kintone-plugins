import type { SmartViewEdition } from './contract';

export const smartViewEdition: SmartViewEdition = {
  id: 'oss',
  key: 'smart-view',
  localStorageKey: 'ribbit-smart-view',
  bannerUrl: 'https://promotion.konomi.app/kintone-plugin/sidebar/',
  defaultPaginationChunk: 20,
  limits: {
    maxExtractedInputs: 1,
    maxFormatRules: 1,
    maxMinigraphFields: 1,
  },
  features: {
    join: false,
    edit: false,
    delete: false,
    bulkUpdate: false,
    csvExport: false,
    sortable: false,
    paginationChunkEditable: false,
  },
};
