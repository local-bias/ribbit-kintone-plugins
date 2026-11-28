import {
  getMetaFields_UNSTABLE,
  getMetaSubtable_UNSTABLE,
  getMetaSubtableFields_UNSTABLE,
} from '@konomi-app/kintone-utilities';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { type FC, useEffect } from 'react';
import { currentKintoneEventTypeAtom } from '@/desktop/states';
import { isProd } from '@/lib/global';
import { pluginConditionAtom } from '../states';
import { handleLookupAtom } from '../states/lookup';
import { useAttachmentProps } from './attachment-context';

const FieldKeyEventListener: FC = () => {
  const attachmentProps = useAttachmentProps();
  const condition = useAtomValue(pluginConditionAtom(attachmentProps.conditionId));
  const kintoneEvent = useAtomValue(currentKintoneEventTypeAtom);
  const lookup = useSetAtom(handleLookupAtom(attachmentProps));

  // このeffectはinput要素へのkeydownリスナー登録が目的のため、依存配列を意図的に絞っている。
  // - kintoneEvent: effect内では参照しないが、画面遷移でinput要素が作り直されるため再登録の契機として必要
  // - lookup / attachmentProps.rowIndex: 参照のみで再登録は不要 (再実行するとリスナーが二重登録される)
  // biome-ignore lint/correctness/useExhaustiveDependencies: 上記コメントの通り依存配列を意図的に制御しているため
  useEffect(() => {
    if (!condition) {
      return;
    }
    let inputElement = null;
    if (condition.type === 'single') {
      const fields = getMetaFields_UNSTABLE() ?? [];
      const targetField = fields.find((field) => field?.var === condition.dstField);
      if (!targetField) {
        !isProd && console.error('dstFieldのメタ情報が取得できませんでした', condition);
        return;
      }

      inputElement = document.querySelector<HTMLInputElement>(
        `.value-${targetField.id} > div input`
      );
    } else if (attachmentProps.rowIndex !== undefined) {
      const subtableFields = getMetaSubtable_UNSTABLE() ?? [];
      const subtableField = subtableFields.find(
        (field) => field?.var === condition.dstSubtableFieldCode
      );
      if (!subtableField) {
        !isProd && console.error('dstSubtableFieldCodeのメタ情報が取得できませんでした', condition);
        return;
      }
      const insubtableFields = getMetaSubtableFields_UNSTABLE(subtableField.var) ?? [];
      const targetField = insubtableFields.find(
        (field) => field?.var === condition.dstInsubtableFieldCode
      );
      if (!targetField) {
        !isProd &&
          console.error('dstInsubtableFieldCodeのメタ情報が取得できませんでした', condition);
        return;
      }

      inputElement = document.querySelector<HTMLInputElement>(
        `.subtable-${subtableField.id} tbody tr:nth-of-type(${attachmentProps.rowIndex + 1}) .value-${targetField.id} > div input`
      );
    }

    if (!inputElement) {
      !isProd &&
        console.error(
          'ルックアップボタンを設置するフィールドのinput要素の取得に失敗しました',
          condition
        );
      return;
    }

    inputElement.addEventListener('keydown', async (e) => {
      if (e.key !== 'Enter') {
        return;
      }
      lookup();
    });
  }, [condition, kintoneEvent]);

  return null;
};

export default FieldKeyEventListener;
