import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { PLUGIN_NAME } from '@/lib/constants';
import { isProd } from '@/lib/global';
import { store } from '@/lib/store';
import { areKintoneFieldValuesEqual } from '@/lib/utils';
import type { PluginCondition } from '@/schema/plugin-config';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtLookupAtom, valueAtStartAtom } from '../states';

export const onFieldChange = async (params: {
  condition: PluginCondition;
  record: kintoneAPI.RecordData;
}) => {
  const { condition, record } = params;

  const attachmentProps: AttachmentProps = { conditionId: condition.id };
  const dstField = record[condition.dstField];
  if (!dstField) {
    console.error(
      `[${PLUGIN_NAME}] コピー先フィールド(${condition.dstField})がレコードに存在しません`
    );
    return;
  }
  const currentValue = dstField.value;
  const valueAtStart = store.get(valueAtStartAtom(attachmentProps));
  const valueAtLookup = store.get(valueAtLookupAtom(attachmentProps));

  if (
    areKintoneFieldValuesEqual(currentValue, valueAtStart) ||
    areKintoneFieldValuesEqual(currentValue, valueAtLookup)
  ) {
    return;
  }

  store.set(isAlreadyLookupedAtom({ conditionId: condition.id }), false);
  !isProd && console.log('🗑️ reset alreadyLookupAtom');
};
