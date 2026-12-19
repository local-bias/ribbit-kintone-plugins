import { SelectField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom, viewFieldsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const frozenFieldCountAtom = getConditionPropertyAtom('frozenFieldCount');

const FrozenFieldCountForm: FC = () => {
  const [frozenFieldCount, setFrozenFieldCount] = useAtom(frozenFieldCountAtom);
  const viewFields = useAtomValue(viewFieldsAtom);

  const options = [
    { value: '0', label: t('config.app.form.frozenFieldCount.none') },
    ...viewFields.map((field, index) => ({
      value: String(index + 1),
      label: `${index + 1} - ${field.displayName || field.fieldCode}`,
    })),
  ];

  return (
    <SelectField
      label={t('config.app.form.frozenFieldCount.label')}
      value={String(frozenFieldCount)}
      options={options}
      width='md'
      onChange={(e) => setFrozenFieldCount(Number(e.target.value))}
    />
  );
};

export default FrozenFieldCountForm;
