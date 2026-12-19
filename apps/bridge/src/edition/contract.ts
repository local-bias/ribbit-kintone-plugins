import type { kintoneAPI } from '@konomi-app/kintone-utilities';

export type BridgeAuthResult = { authorized: true } | { authorized: false; errorMessage: string };

export type BridgeEdition = {
  readonly id: 'oss' | 'plus';
  readonly bannerUrl: string;
  readonly authenticate: () => Promise<BridgeAuthResult>;
  readonly features: {
    readonly bulkBridge: boolean;
    readonly deleteRelatedRecords: boolean;
  };
  readonly premiumOnlyTriggerEvents: ReadonlySet<string>;
  readonly desktopEvents: readonly kintoneAPI.js.EventType[];
};
