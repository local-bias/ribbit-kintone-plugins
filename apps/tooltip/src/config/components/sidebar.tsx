import { ConfigSidebar } from '@repo/plugin/react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { RESET } from 'jotai/utils';
import { Power } from 'lucide-react';
import { useSnackbar } from 'notistack';
import { type FC, useCallback, useMemo } from 'react';
import {
  commonConfigAtom,
  sanitizedPluginConditionsAtom,
  selectedConditionIdAtom,
  toggleConditionEnabledAtom,
} from '@/config/states/plugin';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { t } from '@/lib/i18n';
import { getNewCondition, resolveTooltipDesign } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const SidebarIcon = ({ condition }: { condition: PluginCondition }) => {
  const common = useAtomValue(commonConfigAtom);
  const { type, emoji, iconType, iconColor } = resolveTooltipDesign(condition, common);

  if (type === 'emoji') {
    return <span className='text-xl'>{emoji}</span>;
  }
  return <TooltipIcon iconType={iconType} iconColor={iconColor} />;
};

const isPluginConditionMet = (condition: PluginCondition): boolean =>
  LatestPluginConditionSchema.safeParse(condition).success;

const Sidebar: FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const commonConfig = useAtomValue(commonConfigAtom);
  const toggleConditionEnabled = useSetAtom(toggleConditionEnabledAtom);

  const label = useCallback((params: { condition: PluginCondition; index: number }) => {
    const { condition, index } = params;
    const fieldLabel = condition.fieldCode || '未設定';

    return (
      <div className='pl-0 bg-transparent border-0 cursor-pointer outline-none text-left text-gray-600 text-sm grid grid-cols-[auto_1fr] items-center'>
        <SidebarIcon condition={condition} />
        <div className='pl-4'>
          <div className='text-[11px] text-gray-400'>{`設定${index + 1}`}</div>
          <div>{fieldLabel}</div>
        </div>
      </div>
    );
  }, []);

  const createNewCondition = useCallback(() => getNewCondition(commonConfig), [commonConfig]);

  const onConditionDelete = useCallback(
    (deletedId: string) => {
      if (selectedConditionId === deletedId) {
        setSelectedConditionId(RESET);
      }
    },
    [selectedConditionId, setSelectedConditionId]
  );

  const contextMenuItems = useMemo(
    () => [
      {
        component: (condition: PluginCondition) => (
          <>
            <Power
              strokeWidth={1.5}
              style={{
                marginRight: '8px',
                width: '18px',
                height: '18px',
                color: condition.enabled ? '#d97706' : '#16a34a',
              }}
            />
            {condition.enabled ? 'この設定を無効にする' : 'この設定を有効にする'}
          </>
        ),
        onClick: (condition: PluginCondition) => {
          toggleConditionEnabled(condition.id);
          enqueueSnackbar(condition.enabled ? '設定を無効にしました' : '設定を有効にしました', {
            variant: 'success',
          });
        },
      },
    ],
    [enqueueSnackbar, toggleConditionEnabled]
  );

  return (
    <ConfigSidebar
      t={t}
      pluginConditionsAtom={sanitizedPluginConditionsAtom}
      selectedConditionIdAtom={selectedConditionIdAtom}
      getNewCondition={createNewCondition}
      isPluginConditionMet={isPluginConditionMet}
      commonTab
      commonTabLabel='共通設定'
      labelComponent={label}
      onConditionDelete={onConditionDelete}
      contextMenuItems={contextMenuItems}
    />
  );
};

export default Sidebar;
