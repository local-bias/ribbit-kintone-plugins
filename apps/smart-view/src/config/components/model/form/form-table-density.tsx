import { SelectField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginTableDensity } from '@/schema/plugin-config';

const TABLE_DENSITIES = [
  { value: 'default', label: t('config.app.form.table-density.default') },
  { value: 'compact', label: t('config.app.form.table-density.compact') },
] satisfies { value: PluginTableDensity; label: string }[];

const state = getConditionPropertyAtom('defaultTableDensity');

const TableDensityForm: FC = () => {
  const [tableDensity, setTableDensity] = useAtom(state);

  return (
    <SelectField
      label={t('config.app.form.table-density.label')}
      value={tableDensity}
      options={TABLE_DENSITIES}
      width='md'
      onChange={(e) => setTableDensity(e.target.value as PluginTableDensity)}
    />
  );
};

export default TableDensityForm;
