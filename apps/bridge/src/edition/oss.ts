import { URL_BANNER } from '@repo/constants';
import { BULK_TRIGGER_EVENT } from '@/lib/plugin';
import type { BridgeEdition } from './contract';

export const bridgeEdition: BridgeEdition = {
  id: 'oss',
  bannerUrl: URL_BANNER,
  authenticate: async () => ({ authorized: true }),
  features: {
    bulkBridge: false,
    deleteRelatedRecords: false,
  },
  premiumOnlyTriggerEvents: new Set(['delete', 'process', BULK_TRIGGER_EVENT]),
  desktopEvents: [
    'app.record.create.submit.success',
    'app.record.edit.submit.success',
    'app.record.index.edit.submit.success',
  ],
};
