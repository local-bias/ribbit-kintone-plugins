import { MenuItem, TextField } from '@mui/material';
import { useAtom, useAtomValue } from '@repo/jotai';
import type { ChangeEventHandler, FC } from 'react';
import { getConditionPropertyAtom, viewFieldsAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const frozenFieldCountAtom = getConditionPropertyAtom('frozenFieldCount');

const FrozenFieldCountForm: FC = () => {
  const [frozenFieldCount, setFrozenFieldCount] = useAtom(frozenFieldCountAtom);
  const viewFields = useAtomValue(viewFieldsAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setFrozenFieldCount(Number(e.target.value));
  };

  return (
    <div style={{ marginTop: '12px' }}>
      <TextField
        label={t('config.app.form.frozenFieldCount.label')}
        select
        variant='outlined'
        color='primary'
        value={frozenFieldCount}
        onChange={onChange}
        sx={{ width: '220px' }}
      >
        <MenuItem value={0}>{t('config.app.form.frozenFieldCount.none')}</MenuItem>
        {viewFields.map((field, index) => (
          <MenuItem key={field.id} value={index + 1}>
            {index + 1} - {field.displayName || field.fieldCode}
          </MenuItem>
        ))}
      </TextField>
    </div>
  );
};

export default FrozenFieldCountForm;
