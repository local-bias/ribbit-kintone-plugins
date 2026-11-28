import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { PLUGIN_NAME } from '@/lib/constants';
import { isProd } from '@/lib/global';
import { store } from '@/lib/store';
import type { PluginCondition } from '@/schema/plugin-config';
import { lookup } from '../embedding-lookup-button/action';
import type { AttachmentProps } from '../embedding-lookup-button/app';
import { isAlreadyLookupedAtom, valueAtStartAtom } from '../states';
import { applyError } from './common';

export const subtableModeOnSave = async (params: {
  event: kintoneAPI.js.Event;
  condition: PluginCondition;
}) => {
  const { event, condition } = params;
  try {
    const subtable = event.record[condition.dstSubtableFieldCode] as kintoneAPI.field.Subtable;
    if (!subtable) {
      !isProd && console.error('subtable not found');
      return;
    }

    let lookuped = event.record;

    for (let rowIndex = 0; rowIndex < subtable.value.length; rowIndex++) {
      try {
        const row = subtable.value[rowIndex];
        if (!row) {
          continue;
        }
        const attachmentProps: AttachmentProps = { conditionId: condition.id, rowIndex };

        const valueAtStart = store.get(valueAtStartAtom(attachmentProps));
        const isAlreadyLookuped = store.get(isAlreadyLookupedAtom(attachmentProps));
        const dstField = row.value[condition.dstInsubtableFieldCode];

        if (!dstField?.value || dstField.value === valueAtStart || isAlreadyLookuped) {
          continue;
        }

        //@ts-expect-error dts-genの型情報に`error`プロパティが存在しないため
        dstField.error = null;

        lookuped = await lookup({
          condition,
          attachmentProps,
          record: lookuped,
        });
      } catch (error) {
        await applyError({ condition, event, error, rowIndex });
      }
    }

    event.record = lookuped;
  } catch (error: any) {
    console.error(`[${PLUGIN_NAME}] レコード保存時のルックアップ実行でエラーが発生しました`, {
      error,
    });
    await applyError({ condition, event, error });
  }
};
