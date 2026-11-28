import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { PLUGIN_NAME } from '@/lib/constants';
import { store } from '@/lib/store';
import { areKintoneFieldValuesEqual } from '@/lib/utils';
import type { PluginCondition } from '@/schema/plugin-config';
import { getDstSubtable } from '../common';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtLookupAtom, valueAtStartAtom } from '../states';

export const onInsubtableFieldChange = async (params: {
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
}) => {
  const { condition, record } = params;

  const subtable = getDstSubtable({ condition, record });
  if (!subtable) {
    console.error(`[${PLUGIN_NAME}] サブテーブルが見つかりませんでした`);
    return;
  }

  subtable.value.forEach((row, rowIndex) => {
    const attachmentProps: AttachmentProps = { conditionId: condition.id, rowIndex };

    const dstInsubtableField = row.value[condition.dstInsubtableFieldCode];
    if (!dstInsubtableField) {
      console.error(
        `[${PLUGIN_NAME}] コピー先フィールド(${condition.dstInsubtableFieldCode})がサブテーブル行に存在しません`
      );
      return;
    }
    const currentValue = dstInsubtableField.value;

    const valueAtStart = store.get(valueAtStartAtom(attachmentProps));
    const valueAtLookup = store.get(valueAtLookupAtom(attachmentProps));

    if (
      areKintoneFieldValuesEqual(currentValue, valueAtStart) ||
      areKintoneFieldValuesEqual(currentValue, valueAtLookup)
    ) {
      return;
    }
    store.set(isAlreadyLookupedAtom(attachmentProps), false);
  });
};
