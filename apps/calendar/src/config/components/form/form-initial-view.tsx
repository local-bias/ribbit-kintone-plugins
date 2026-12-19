import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { t } from '@/lib/i18n-plugin';
import type { PluginCondition } from '@/schema/plugin-config';
import { initialViewState } from '../../states/plugin';

const VIEW_LIST: { labelKey: Parameters<typeof t>[0]; viewType: PluginCondition['initialView'] }[] =
  [
    { labelKey: 'config.initialView.dayGridMonth', viewType: 'dayGridMonth' },
    { labelKey: 'config.initialView.timeGridWeek', viewType: 'timeGridWeek' },
    { labelKey: 'config.initialView.timeGridFiveDay', viewType: 'timeGridFiveDay' },
    { labelKey: 'config.initialView.timeGridThreeDay', viewType: 'timeGridThreeDay' },
    { labelKey: 'config.initialView.timeGridDay', viewType: 'timeGridDay' },
  ];

const Container: FC = () => {
  const [initialView, setInitialView] = useAtom(initialViewState);

  return (
    <SelectField
      label={t('config.form.calendarType')}
      value={initialView}
      width='lg'
      options={VIEW_LIST.map(({ labelKey, viewType }) => ({
        value: viewType,
        label: t(labelKey),
      }))}
      onChange={(event) =>
        setInitialView(event.currentTarget.value as PluginCondition['initialView'])
      }
    />
  );
};

export default Container;
