import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { setFieldError } from '@repo/utils';
import { t } from '@/lib/i18n';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtStartAtom } from '../states';

export const validateSingleMode = (params: {
  record: kintoneAPI.RecordData;
  condition: PluginCondition;
}): { result: boolean } => {
  const { record, condition } = params;
  const { id, dstField } = condition;
  const attachmentProps: AttachmentProps = { conditionId: id };
  if (!record[dstField]?.value) {
    return { result: true };
  }

  const isAlreadyLookuped = store.get(isAlreadyLookupedAtom(attachmentProps));
  const valueAtStart = store.get(valueAtStartAtom(attachmentProps));

  const currentValue = record[dstField].value;

  // レコード編集開始時から値が変更されており、かつルックアップが実行されていない場合はエラー
  if (valueAtStart !== currentValue && !isAlreadyLookuped) {
    setFieldError(record[dstField], t('desktop.fieldError.buttonNotPressedError'));
    return { result: false };
  }
  return { result: true };
};
