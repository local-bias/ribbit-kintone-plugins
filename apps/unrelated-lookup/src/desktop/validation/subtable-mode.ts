import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { t } from '@/lib/i18n';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtStartAtom } from '../states';

export const validateSubtableMode = (params: {
  record: kintoneAPI.RecordData;
  condition: PluginCondition;
}): { result: boolean } => {
  const { record, condition } = params;
  const { id, dstSubtableFieldCode, dstInsubtableFieldCode } = condition;
  if (!record[dstSubtableFieldCode] || record[dstSubtableFieldCode].type !== 'SUBTABLE') {
    return { result: true };
  }

  const subtable = record[dstSubtableFieldCode] as kintoneAPI.field.Subtable;

  let result = true;

  subtable.value.forEach(({ value }, rowIndex) => {
    if (!value[dstInsubtableFieldCode]) {
      return;
    }

    const attachmentProps: AttachmentProps = { conditionId: id, rowIndex };
    const isAlreadyLookuped = store.get(isAlreadyLookupedAtom(attachmentProps));
    const valueAtStart = store.get(valueAtStartAtom(attachmentProps));

    const currentValue = value[dstInsubtableFieldCode].value;

    // レコード編集開始時から値が変更されており、かつルックアップが実行されていない場合はエラー
    if (valueAtStart !== currentValue && !isAlreadyLookuped) {
      //@ts-expect-error dts-genの型情報に`error`プロパティが存在しないため
      value[dstInsubtableFieldCode].error = t('desktop.fieldError.buttonNotPressedError');
      result = false;
    }
  });

  return { result };
};
