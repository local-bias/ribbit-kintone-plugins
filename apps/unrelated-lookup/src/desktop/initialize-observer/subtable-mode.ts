import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtStartAtom } from '../states';

export const initializeSubtableMode = (params: {
  record: kintoneAPI.RecordData;
  condition: PluginCondition;
}) => {
  const { record, condition } = params;
  const { id, dstSubtableFieldCode, dstInsubtableFieldCode } = condition;
  if (!record[dstSubtableFieldCode]) {
    return;
  }
  const subtable = record[dstSubtableFieldCode] as kintoneAPI.field.Subtable;

  subtable.value.forEach((row, rowIndex) => {
    if (!row.value[dstInsubtableFieldCode]) {
      return;
    }

    const attachmentProps: AttachmentProps = { conditionId: id, rowIndex };
    store.set(valueAtStartAtom(attachmentProps), row.value[dstInsubtableFieldCode].value);
    store.set(isAlreadyLookupedAtom(attachmentProps), false);
  });
};
