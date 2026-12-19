import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import type { Atom } from 'jotai';
import type { FC } from 'react';
import type { AttachmentAtomParams } from '@/desktop/embedding-lookup-button/states/plugin';
import type { HandledRecord } from '@/desktop/embedding-lookup-button/states/records';
import type { PluginCondition } from '@/schema/plugin-config';

export type LookupAuthResult = {
  authorized: boolean;
  errorMessage?: string;
};

export type LookupEdition = {
  readonly id: 'oss' | 'plus';
  readonly bannerUrl: string;
  readonly defaultPaginationChunk: number;
  readonly features: {
    readonly subtable: boolean;
    readonly dynamicConditions: boolean;
    readonly paginationChunkEditable: boolean;
  };
};

export type LookupDesktopEdition = {
  readonly authAtom: Atom<Promise<LookupAuthResult>>;
  readonly embeddingSubtableMode: (params: {
    condition: PluginCondition;
    record: kintoneAPI.RecordData;
  }) => void;
  readonly initializeSubtableMode: (params: {
    condition: PluginCondition;
    record: kintoneAPI.RecordData;
  }) => void;
  readonly onInsubtableFieldChange: (params: {
    condition: PluginCondition;
    record: kintoneAPI.RecordData;
  }) => void;
  readonly subtableModeOnSave: (params: {
    event: kintoneAPI.js.Event;
    condition: PluginCondition;
  }) => Promise<void>;
  readonly validateSubtableMode: (params: {
    condition: PluginCondition;
    record: kintoneAPI.RecordData;
  }) => void;
  readonly DynamicConditionsForm: FC;
  readonly getDynamicFilteredRecordsAtom: (
    params: AttachmentAtomParams
  ) => Atom<Promise<HandledRecord[]> | HandledRecord[]>;
};
