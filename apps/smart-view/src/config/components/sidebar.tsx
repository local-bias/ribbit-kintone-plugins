import { Skeleton } from '@mui/material';
import { BundledSidebar } from '@repo/kintone-react';
import { toast } from '@repo/ui/web-components';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { pluginConditionsAtom, selectedConditionIdAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { getNewCondition, validatePluginCondition } from '@/lib/plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { customViewsAtom } from '../states/kintone';

const AwaitedLabel: FC<{ condition: PluginCondition }> = ({ condition }) => {
  const views = useAtomValue(customViewsAtom);
  const found = Object.values(views).find((view) => view.id === condition.viewId);
  return <>{`${found?.name ?? t('config.app.sidebar.label.default')}`}</>;
};

const Label: FC<{ condition: PluginCondition; index: number }> = ({ condition, index }) => {
  return (
    <div>
      <div className='text-[11px] leading-4 text-gray-400'>
        {t('config.app.sidebar.label.heading')}
        {index + 1}
      </div>
      <div className='text-sm text-gray-600'>
        <Suspense fallback={<Skeleton variant='text' width={120} />}>
          <AwaitedLabel condition={condition} />
        </Suspense>
      </div>
    </div>
  );
};

const Sidebar: FC = () => {
  const [conditions, setConditions] = useAtom(pluginConditionsAtom);
  const [selectedConditionId, setSelectedConditionId] = useAtom(selectedConditionIdAtom);
  const label = (params: { condition: PluginCondition; index: number }) => <Label {...params} />;

  const onSelectedConditionChange = (condition: PluginCondition | null) => {
    setSelectedConditionId(condition?.id ?? conditions[0]?.id ?? '');
  };

  const onConditionDelete = () => {
    toast.success(t('config.app.sidebar.toast.delete'));
  };

  return (
    <BundledSidebar
      appendButtonLabel={t('config.app.sidebar.append-button.label')}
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
          toast.success(t('config.app.sidebar.toast.copy'));
        },
        onPaste: () => {
          toast.success(t('config.app.sidebar.toast.paste'));
          return null;
        },
        onPasteFailure: () => {
          toast.error(t('config.app.sidebar.toast.paste.failure'));
        },
        onPasteValidation: (condition) => {
          try {
            validatePluginCondition(condition);
          } catch (error) {
            return false;
          }
          return true;
        },
        onPasteValidationError: () => {
          toast.error(t('config.app.sidebar.toast.paste.error.validation'));
        },
      }}
    />
  );
};

export default Sidebar;
