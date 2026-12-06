import { Chip } from '@mui/material';
import { ToastConfigSidebar } from '@repo/plugin/react/toast';
import { Circle, X } from 'lucide-react';
import { type FC, type ReactNode, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { isProd } from '@/lib/global';
import { t } from '@/lib/i18n';
import { getNewCondition, validateCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';

const isPluginConditionMet = (condition: PluginCondition): boolean => {
  try {
    validateCondition(condition);
    return true;
  } catch (error) {
    !isProd && console.error(error);
    return false;
  }
};

const Sidebar: FC = () => {
  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;

    let label: string | ReactNode = '未設定';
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

  return (
    <ToastConfigSidebar
      t={t}
      pluginConditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab={false}
      labelComponent={label}
    />
  );
};

export default Sidebar;
