import { BundledSidebar } from '@konomi-app/kintone-utilities-react';
import { useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { Power } from 'lucide-react';
import { useSnackbar } from 'notistack';
import { type FC, type SetStateAction, useCallback, useMemo } from 'react';
import {
  commonConfigAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
  toggleConditionEnabledAtom,
} from '@/config/states/plugin';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { getNewCondition, resolveTooltipDesign, sanitizeCondition } from '@/lib/plugin';
import { LatestPluginConditionSchema, type PluginCondition } from '@/schema/plugin-config';

const SidebarIcon = ({ condition }: { condition: PluginCondition }) => {
  const common = useAtomValue(commonConfigAtom);
  const { type, emoji, iconType, iconColor } = resolveTooltipDesign(condition, common);

  if (type === 'emoji') {
    return <span className='text-xl'>{emoji}</span>;
  }
  return <TooltipIcon iconType={iconType} iconColor={iconColor} />;
};

const Sidebar: FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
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

  const setSanitizedConditions = useCallback(
    (next: SetStateAction<PluginCondition[]>) => {
      setConditions((prev) => {
        const resolved = typeof next === 'function' ? next(prev) : next;
        return resolved.map((condition) => sanitizeCondition(condition));
      });
    },
    [setConditions]
  );

  const onSelectedConditionChange = (condition: PluginCondition | null) => {
    setSelectedConditionId(condition?.id ?? null);
  };

  const onConditionDelete = (deletedId: string) => {
    if (selectedConditionId === deletedId) {
      setSelectedConditionId(RESET);
    }
    enqueueSnackbar('設定情報を削除しました', { variant: 'success' });
  };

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
    <BundledSidebar
      conditions={conditions}
      setConditions={setSanitizedConditions}
      getNewCondition={createNewCondition}
      labelComponent={label}
      onSelectedConditionChange={onSelectedConditionChange}
      selectedConditionId={selectedConditionId}
      commonTab
      commonTabLabel='共通設定'
      onConditionDelete={onConditionDelete}
      contextMenuItems={contextMenuItems}
      context={{
        onCopy: () => {
          enqueueSnackbar('設定情報をコピーしました', { variant: 'success' });
        },
        onPaste: () => {
          enqueueSnackbar('設定情報を貼り付けました', { variant: 'success' });
          return null;
        },
        onPasteFailure: () => {
          enqueueSnackbar('設定情報の形式が正しくありません', { variant: 'error' });
        },
        onPasteValidation: (condition) => LatestPluginConditionSchema.safeParse(condition).success,
        onPasteValidationError: () => {
          enqueueSnackbar('設定情報の形式が正しくありません', { variant: 'error' });
        },
      }}
    />
  );
};

export default Sidebar;
