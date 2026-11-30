import { BundledSidebar } from '@konomi-app/kintone-utilities-react';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Tooltip } from '@mui/material';
import { useAtom, useAtomValue, useSetAtom } from '@repo/jotai';
import { RESET } from '@repo/jotai/utils';
import { Power } from 'lucide-react';
import { useSnackbar } from 'notistack';
import { type FC, type SetStateAction, useCallback, useMemo } from 'react';
import { appFieldLabelMapAtom } from '@/config/states/kintone';
import {
  commonConfigAtom,
  conditionWarningsMapAtom,
  pluginConditionsAtom,
  selectedConditionIdAtom,
  toggleConditionEnabledAtom,
} from '@/config/states/plugin';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { getNewCondition, resolveTooltipDesign, sanitizeCondition } from '@/lib/plugin';
import { TARGET_EVENT_OPTIONS } from '@/lib/tooltip-presets';
import {
  LatestPluginConditionSchema,
  type PluginCommonConfig,
  type PluginCondition,
} from '@/schema/plugin-config';

const SidebarIcon = ({
  condition,
  common,
}: {
  condition: PluginCondition;
  common: PluginCommonConfig;
}) => {
  const design = resolveTooltipDesign(condition, common);

  if (design.type === 'emoji') {
    return <span className='text-lg leading-none'>{design.emoji}</span>;
  }
  return <TooltipIcon iconType={design.iconType} iconColor={design.iconColor} iconSize='sm' />;
};

const SidebarConditionLabel: FC<{ condition: PluginCondition; index: number }> = ({
  condition,
  index,
}) => {
  const common = useAtomValue(commonConfigAtom);
  const fieldLabelMap = useAtomValue(appFieldLabelMapAtom);
  const warningsMap = useAtomValue(conditionWarningsMapAtom);

  const warnings = warningsMap.get(condition.id) ?? [];
  const fieldCode = condition.fieldCode.trim();
  const fieldLabel = fieldCode ? fieldLabelMap.get(fieldCode) : undefined;
  const primaryTitle = fieldLabel || fieldCode || '未設定';
  const showFieldCodeSub = Boolean(fieldLabel && fieldLabel !== fieldCode);

  const activeBadges = TARGET_EVENT_OPTIONS.filter((option) =>
    condition.targetEvents.includes(option.value)
  );

  return (
    <div
      className={`pl-0 bg-transparent border-0 cursor-pointer outline-none text-left text-sm grid grid-cols-[auto_1fr] items-start gap-2.5 ${
        condition.enabled ? 'text-gray-700' : 'text-gray-400 opacity-65'
      }`}
    >
      <div className='pt-0.5'>
        <SidebarIcon condition={condition} common={common} />
      </div>
      <div className='min-w-0'>
        <div className='flex items-center justify-between gap-1'>
          <span className='text-[11px] text-gray-400'>{`設定${index + 1}`}</span>
          <div className='flex items-center gap-1'>
            {!condition.enabled && (
              <span className='inline-flex items-center rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-medium text-gray-600 leading-none'>
                無効
              </span>
            )}
            {warnings.length > 0 && (
              <Tooltip
                arrow
                title={
                  <div className='space-y-1 text-xs'>
                    {warnings.map((w) => (
                      <div key={w.code}>・{w.message}</div>
                    ))}
                  </div>
                }
              >
                <span className='inline-flex items-center text-amber-500'>
                  <WarningAmberRoundedIcon sx={{ fontSize: 16 }} />
                </span>
              </Tooltip>
            )}
          </div>
        </div>
        <div className='truncate font-medium leading-snug'>{primaryTitle}</div>
        {showFieldCodeSub && (
          <div className='truncate text-[11px] text-gray-400 leading-tight'>{fieldCode}</div>
        )}
        <div className='mt-1 flex flex-wrap gap-1'>
          {activeBadges.length > 0 ? (
            activeBadges.map((badge) => (
              <span
                key={badge.value}
                className='inline-flex items-center rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 leading-none'
              >
                {badge.shortLabel}
              </span>
            ))
          ) : (
            <span className='inline-flex items-center rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 leading-none'>
              画面なし
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
  const { enqueueSnackbar } = useSnackbar();
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const commonConfig = useAtomValue(commonConfigAtom);
  const toggleConditionEnabled = useSetAtom(toggleConditionEnabledAtom);

  const label = useCallback(
    (params: { condition: PluginCondition; index: number }) => (
      <SidebarConditionLabel condition={params.condition} index={params.index} />
    ),
    []
  );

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
