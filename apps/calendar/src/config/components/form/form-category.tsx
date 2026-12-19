import { useAtom } from 'jotai';
import type { FC } from 'react';
import { selectableFieldsAtom } from '@/config/states/kintone';
import { calendarCategoryState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const Component: FC = () => {
  const [categoryField, setCategoryField] = useAtom(calendarCategoryState);

  return (
    <ConfigFieldSelect
      fieldPropertiesAtom={selectableFieldsAtom}
      onChange={setCategoryField}
      fieldCode={categoryField}
      placeholder={t('config.form.selectField')}
    />
  );
};

export default Component;
