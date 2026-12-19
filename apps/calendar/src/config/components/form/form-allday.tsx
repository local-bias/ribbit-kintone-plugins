import { SelectField, Skeleton, Stack } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { alldayOptionsAtom, checkboxFieldsAtom } from '@/config/states/kintone';
import { alldayOptionState, calendarAllDayState, enablesAllDayState } from '@/config/states/plugin';
import { t } from '@/lib/i18n-plugin';
import { ConfigFieldSelect } from './field-select';

const AllDayOptionForm: FC = () => {
  const [alldayOption, setAlldayOption] = useAtom(alldayOptionState);
  const alldayOptions = useAtomValue(alldayOptionsAtom);

  return (
    <SelectField
      label={t('config.form.allDayValue')}
      value={alldayOption}
      width='lg'
      options={alldayOptions.map((code) => ({ value: code, label: code }))}
      onChange={(event) => setAlldayOption(event.currentTarget.value)}
    />
  );
};

const AllDayForm: FC = () => {
  const enablesAllday = useAtomValue(enablesAllDayState);
  const [alldayField, setAlldayField] = useAtom(calendarAllDayState);

  if (!enablesAllday) {
    return null;
  }

  return (
    <Stack gap='md'>
      <ConfigFieldSelect
        fieldPropertiesAtom={checkboxFieldsAtom}
        onChange={setAlldayField}
        fieldCode={alldayField}
        placeholder={t('config.form.selectField')}
      />
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <AllDayOptionForm />
      </Suspense>
    </Stack>
  );
};

export default AllDayForm;
