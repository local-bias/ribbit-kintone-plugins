import { Badge } from '@repo/design-system';
import { DesignSystemConfigSidebar } from '@repo/plugin/design-system';
import { Circle, X } from 'lucide-react';
import { type FC, type ReactNode, useCallback } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const parseCondition = (parsed: unknown): PluginCondition | null => {
  const result = LatestPluginConditionSchema.safeParse(parsed);
  return result.success ? result.data : null;
};

const Sidebar: FC = () => {
  const renderLabel = useCallback((params: { condition: PluginCondition; index: number }) => {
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
          <div className='flex flex-col gap-1'>
            <div>
              {condition.srcField} → {condition.dstField}
            </div>
            <div className='flex flex-wrap gap-1'>
              {condition.lookupToggleRules?.map((rule, ruleIndex) => {
                const isNegative = /^not/.test(rule.operator);
                return (
                  <Badge
                    key={`${rule.fieldCode}-${rule.operator}-${rule.value}-${ruleIndex}`}
                    tone={isNegative ? 'destructive' : 'success'}
                    icon={
                      isNegative ? (
                        <X className='size-3' strokeWidth={2} />
                      ) : (
                        <Circle className='size-3' strokeWidth={2} />
                      )
                    }
                  >
                    {rule.value}
                  </Badge>
                );
              })}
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
      <div className='flex flex-col gap-0.5'>
        <div className='text-2xs text-fg-subtle'>{`設定${index + 1}`}</div>
        <div className='text-sm'>{label}</div>
      </div>
    );
  }, []);

  return (
    <DesignSystemConfigSidebar
      t={t}
      conditionsAtom={pluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={getNewCondition}
      parseCondition={parseCondition}
      showCommonTab={false}
      renderLabel={renderLabel}
    />
  );
};

export default Sidebar;
