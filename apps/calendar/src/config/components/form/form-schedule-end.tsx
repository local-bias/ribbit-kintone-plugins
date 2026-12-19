import { useAtom } from 'jotai';
import type { FC } from 'react';
import { dateTimeFieldsAtom } from '@/config/states/kintone';
import { calendarEndState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const Component: FC = () => {
  const [fieldCode, setFieldCode] = useAtom(calendarEndState);

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={dateTimeFieldsAtom}
      onChange={setFieldCode}
      fieldCode={fieldCode}
      placeholder={t('config.form.selectField')}
    />
  );
};

export default Component;
