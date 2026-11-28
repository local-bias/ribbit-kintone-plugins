import { toast } from '@konomi-app/ui';
import { Chip } from '@mui/material';
import { useAtom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { BundledSidebar } from '@repo/kintone-react';
import { Circle, X } from 'lucide-react';
import { type FC, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { isProd } from '@/lib/global';
import { getNewCondition, validateCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const Sidebar: FC = () => {
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;

    let label: string | React.ReactNode = '未設定';
    if (
      condition.type === 'single' &&
      condition.srcAppId &&
      condition.srcField &&
      condition.dstField
    ) {
      if (condition.isLookupToggleEnabled) {
        label = (
          <div>
            <div>
              {condition.srcField} → {condition.dstField}
            </div>
            <div className='flex flex-wrap gap-1 mt-1'>
              {condition.lookupToggleRules?.map((rule) => (
                <Chip
                  key={`${rule.fieldCode}-${rule.operator}-${rule.value}`}
                  label={
                    <>
                      {/^not/.test(rule.operator) ? (
                        <X width={12} className='inline-block text-red-500 mr-1' />
                      ) : (
                        <Circle width={12} className='inline-block text-green-500 mr-1' />
                      )}
                      {rule.value}
                    </>
                  }
                  size='small'
                  variant='outlined'
                />
              ))}
            </div>
          </div>
        );
      } else {
        label = `${condition.srcField} → ${condition.dstField}`;
      }
    }
    if (
      condition.type === 'subtable' &&
      condition.srcAppId &&
      condition.srcField &&
      condition.dstSubtableFieldCode &&
      condition.dstInsubtableFieldCode
    ) {
      label = `${condition.srcField} → ${condition.dstInsubtableFieldCode}(${condition.dstSubtableFieldCode})`;
    }

    return (
      <div>
        <div className='text-[11px] text-gray-400'>{`設定${index + 1}`}</div>
        <div>{label}</div>
      </div>
    );
  }, []);

  const onSelectedConditionChange = (condition: PluginCondition | null) => {
    setSelectedConditionId(condition?.id ?? RESET);
  };

  const onConditionDelete = () => {
    toast.success('設定情報を削除しました');
  };

  return (
    <BundledSidebar
      conditions={conditions}
      setConditions={setConditions}
      getNewCondition={getNewCondition}
      labelComponent={label}
      onSelectedConditionChange={onSelectedConditionChange}
      selectedConditionId={selectedConditionId}
      onConditionDelete={onConditionDelete}
      context={{
        onCopy: () => {
          console.log('copied');
          toast.success('設定情報をコピーしました');
        },
        onPaste: () => {
          toast.success('設定情報を貼り付けました');
          return null;
        },
        onPasteFailure: () => {
          toast.error('設定情報の形式が正しくありません');
        },
        onPasteValidation: (condition) => {
          try {
            validateCondition(condition);
          } catch (error) {
            !isProd && console.error(error);
            return false;
          }
          return true;
        },
        onPasteValidationError: () => {
          toast.error('設定情報の形式が正しくありません');
        },
      }}
    />
  );
};

export default Sidebar;
