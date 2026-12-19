import {
  Checkbox,
  FormDescription,
  FormSection,
  MultiActionCombobox,
  MultiStatusCombobox,
  Skeleton,
  Stack,
  Tooltip,
} from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { bridgeEdition } from '#edition';
import { srcAppStatusState } from '@/config/states/kintone';
import { processActionsAtom, processStatusesAtom, triggerEventsAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { BULK_TRIGGER_EVENT } from '@/lib/plugin';

const TRIGGER_EVENT_OPTIONS = [
  { value: 'create', labelKey: 'config.condition.triggerEvents.create' as const },
  { value: 'update', labelKey: 'config.condition.triggerEvents.update' as const },
  { value: 'delete', labelKey: 'config.condition.triggerEvents.delete' as const },
  { value: 'process', labelKey: 'config.condition.triggerEvents.process' as const },
  { value: BULK_TRIGGER_EVENT, labelKey: 'config.condition.triggerEvents.bulk' as const },
] as const;

const comboboxLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const ProcessOptions: FC = () => {
  const status = useAtomValue(srcAppStatusState);
  const [processActions, setProcessActions] = useAtom(processActionsAtom);
  const [processStatuses, setProcessStatuses] = useAtom(processStatusesAtom);

  return (
    <div className='ml-4 border-l border-border pl-4'>
      <Stack gap='sm'>
        <FormDescription>{t('config.condition.processOptions.description')}</FormDescription>
        <MultiActionCombobox
          actions={status.actions ?? []}
          values={processActions}
          onChange={(names) => setProcessActions(names)}
          label={t('config.condition.processOptions.actions.label')}
          placeholder={t('config.condition.processOptions.actions.placeholder')}
          lang={comboboxLang}
          width='full'
        />
        <MultiStatusCombobox
          statuses={status.states ?? {}}
          values={processStatuses}
          onChange={(names) => setProcessStatuses(names)}
          label={t('config.condition.processOptions.statuses.label')}
          placeholder={t('config.condition.processOptions.statuses.placeholder')}
          lang={comboboxLang}
          width='full'
        />
      </Stack>
    </div>
  );
};

const Component: FC = () => {
  const [triggerEvents, setTriggerEvents] = useAtom(triggerEventsAtom);
  const currentEvents = triggerEvents ?? ['create', 'update'];
  const isProcessSelected = currentEvents.includes('process');

  const handleChange = (value: string, checked: boolean) => {
    const newEvents = checked
      ? [...currentEvents, value]
      : currentEvents.filter((e) => e !== value);
    // 最低1つは選択されている状態を維持
    if (newEvents.length === 0) return;
    setTriggerEvents(newEvents);
  };

  return (
    <FormSection
      title={t('config.condition.triggerEvents.title')}
      description={t('config.condition.triggerEvents.description')}
    >
      <Stack gap='md'>
        <div className='flex flex-wrap items-center gap-4'>
          {TRIGGER_EVENT_OPTIONS.map(({ value, labelKey }) => {
            const isPremiumOnly = bridgeEdition.premiumOnlyTriggerEvents.has(value);
            const isDisabled =
              isPremiumOnly || (currentEvents.length === 1 && currentEvents.includes(value));

            const control = (
              <Checkbox
                key={value}
                checked={currentEvents.includes(value)}
                onCheckedChange={(checked) => handleChange(value, checked)}
                disabled={isDisabled}
                label={t(labelKey)}
              />
            );

            if (isPremiumOnly) {
              return (
                <Tooltip key={value} content={t('common.config.plusOnly')}>
                  <span className='inline-flex'>{control}</span>
                </Tooltip>
              );
            }

            return control;
          })}
        </div>
        {isProcessSelected && (
          <Suspense fallback={<Skeleton width='full' height='input' />}>
            <ProcessOptions />
          </Suspense>
        )}
      </Stack>
    </FormSection>
  );
};

const FormTriggerEvents: FC = () => (
  <Suspense fallback={<Skeleton width='full' height='input' />}>
    <Component />
  </Suspense>
);

export default FormTriggerEvents;
