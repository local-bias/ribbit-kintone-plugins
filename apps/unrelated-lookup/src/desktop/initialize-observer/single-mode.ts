import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtStartAtom } from '../states';

export const initializeSingleMode = (params: {
  record: kintoneAPI.RecordData;
  condition: PluginCondition;
}) => {
  const { record, condition } = params;
  const { id, dstField } = condition;
  if (!record[dstField]) {
    return;
  }

  const attachmentProps: AttachmentProps = { conditionId: id };
  store.set(valueAtStartAtom(attachmentProps), record[dstField].value);
  store.set(isAlreadyLookupedAtom(attachmentProps), false);
};
