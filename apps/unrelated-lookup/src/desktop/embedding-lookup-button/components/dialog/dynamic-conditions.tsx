import { css } from '@emotion/css';
import { Switch } from '@mui/material';
import { useAtom, useAtomValue } from '@repo/jotai';
import { produce } from 'immer';
import { type FC, Suspense } from 'react';
import { getDynamicConditionDisplayLabelKey } from '@/lib/dynamic-condition';
import { t } from '@/lib/i18n';
import {
  getDynamicConditionDisplayValue,
  getDynamicConditionDstField,
} from '../../dynamic-condition';
import { dynamicConditionsAtom } from '../../states';
import { currentRecordAtom, srcAppPropertiesAtom } from '../../states/kintone';
import { pluginConditionAtom } from '../../states/plugin';
import { useAttachmentProps } from '../attachment-context';

const DynamicConditionsFormComponent: FC = () => {
  const attachmentProps = useAttachmentProps();
  const currentRecord = useAtomValue(currentRecordAtom);
  const pluginCondition = useAtomValue(pluginConditionAtom(attachmentProps.conditionId));
  const srcAppProperties = useAtomValue(srcAppPropertiesAtom(attachmentProps.conditionId));
  const [dynamicConditions, setDynamicConditions] = useAtom(dynamicConditionsAtom(attachmentProps));

  const toggleCondition = (index: number) => {
    setDynamicConditions(
      produce(dynamicConditions, (draft) => {
        const draftCondition = draft[index];
        if (!draftCondition) {
          return;
        }
        draftCondition.isEnabled = !draftCondition.isEnabled;
      })
    );
  };

  return (
    <>
      {dynamicConditions.map((condition, index) => {
        const { srcAppFieldCode, isEnabled } = condition;

        const dstField = getDynamicConditionDstField({
          condition: pluginCondition,
          dynamicCondition: condition,
          record: currentRecord,
          rowIndex: attachmentProps.rowIndex,
        });
        if (!dstField) {
          return null;
        }

        const dstValue = getDynamicConditionDisplayValue(dstField);
        if (!dstValue) {
          return null;
        }

        const srcLabel =
          Object.values(srcAppProperties).find((p) => p.code === srcAppFieldCode)?.label ??
          srcAppFieldCode;

        return (
          <button
            type='button'
            key={`${condition.conditionType}:${condition.dstAppFieldCode}:${condition.dstAppInsubtableFieldCode}:${condition.srcAppFieldCode}:${condition.type}`}
            onClick={() => toggleCondition(index)}
            className={css`
              appearance: none;
              font-size: 12px;
              border: 1px solid #ddd;
              border-radius: 999px;
              padding: 4px 8px;
              cursor: pointer;
              background-color: ${isEnabled ? '#3498db22' : '#f0f0f0'};
              color: inherit;
              display: inline-flex;
              align-items: center;
            `}
          >
            {t(getDynamicConditionDisplayLabelKey(condition.type), srcLabel, dstValue)}
            <Switch size='small' color='primary' checked={isEnabled} />
          </button>
        );
      })}
    </>
  );
};

const DynamicConditionsForm: FC = () => {
  return (
    <div
      className={css`
        box-sizing: border-box;
        padding: 4px 8px;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      `}
    >
      <Suspense fallback={null}>
        <DynamicConditionsFormComponent />
      </Suspense>
    </div>
  );
};

export default DynamicConditionsForm;
