import { MenuItem, TextField } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { ChangeEventHandler, FC } from 'react';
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

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setTableDensity(e.target.value as PluginTableDensity);
  };

  return (
    <div style={{ marginTop: '12px' }}>
      <TextField
        label={t('config.app.form.table-density.label')}
        select
        variant='outlined'
        color='primary'
        value={tableDensity}
        onChange={onChange}
        sx={{ width: '210px' }}
      >
        {TABLE_DENSITIES.map(({ value, label }) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
    </div>
  );
};

export default TableDensityForm;
