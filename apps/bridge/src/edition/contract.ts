import type { kintoneAPI } from '@konomi-app/kintone-utilities';

export type BridgeEdition = {
  readonly id: 'oss' | 'plus';
  readonly features: {
    readonly bulkBridge: boolean;
    readonly deleteRelatedRecords: boolean;
  };
  readonly premiumOnlyTriggerEvents: ReadonlySet<string>;
  readonly desktopEvents: readonly kintoneAPI.js.EventType[];
};
