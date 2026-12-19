import { useAtom } from 'jotai';
import type { FC } from 'react';
import { stringFieldsAtom } from '@/config/states/kintone';
import { calendarTitleState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const Component: FC = () => {
  const [title, setTitle] = useAtom(calendarTitleState);

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={stringFieldsAtom}
      onChange={setTitle}
      fieldCode={title}
      placeholder={t('config.form.selectField')}
    />
  );
};

export default Component;
