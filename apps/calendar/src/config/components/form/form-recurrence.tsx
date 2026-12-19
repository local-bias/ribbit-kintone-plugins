import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { recurrenceFieldsAtom } from '@/config/states/kintone';
import { calendarRecurrenceState, enablesRecurrenceState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const Component: FC = () => {
  const enablesRecurrence = useAtomValue(enablesRecurrenceState);
  const [recurrenceField, setRecurrenceField] = useAtom(calendarRecurrenceState);

  if (!enablesRecurrence) {
    return null;
  }

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={recurrenceFieldsAtom}
      onChange={setRecurrenceField}
      fieldCode={recurrenceField}
      placeholder={t('config.form.selectField')}
    />
  );
};

export default Component;
