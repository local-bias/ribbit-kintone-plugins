import { atom } from '@repo/jotai';
import { srcAllHandledRecordsAtom } from '@/desktop/embedding-lookup-button/states/records';
import type { LookupAuthResult, LookupDesktopEdition } from './contract';

const ossAuthAtom = atom<Promise<LookupAuthResult>>(async () => ({
  authorized: true,
}));

const NoopDynamicConditionsForm = () => null;

export const lookupDesktopEdition: LookupDesktopEdition = {
  authAtom: ossAuthAtom,
  embeddingSubtableMode: () => undefined,
  initializeSubtableMode: () => undefined,
  onInsubtableFieldChange: () => undefined,
  subtableModeOnSave: async () => undefined,
  validateSubtableMode: () => undefined,
  DynamicConditionsForm: NoopDynamicConditionsForm,
  getDynamicFilteredRecordsAtom: (params) => srcAllHandledRecordsAtom(params.conditionId),
};
