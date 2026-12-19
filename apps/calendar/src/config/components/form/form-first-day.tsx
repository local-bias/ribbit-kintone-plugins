import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { WEEK_DAYS } from '@/lib/calendar';
import { t } from '@/lib/i18n-plugin';
import { FIRST_DAY_TODAY } from '@/schema/calendar';
import { firstDayAtom } from '../../states/plugin';

const FirstDayForm: FC = () => {
  const [firstDay, setFirstDay] = useAtom(firstDayAtom);

  return (
    <SelectField
      label={t('config.form.firstDay')}
      value={String(firstDay)}
      width='sm'
      options={[
        { value: String(FIRST_DAY_TODAY), label: t('config.firstDay.today') },
        ...WEEK_DAYS.map(({ label, value }) => ({ value: String(value), label })),
      ]}
      onChange={(event) => setFirstDay(Number(event.currentTarget.value))}
    />
  );
};

export default FirstDayForm;
