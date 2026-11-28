import { MenuItem, TextField } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { ChangeEventHandler, FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/schema/plugin-config';

type EditMode = PluginCondition['editMode'];

const EDIT_MODES = [
  { value: 'simple', label: t('config.app.form.editMode.simple') },
  { value: 'detail', label: t('config.app.form.editMode.detail') },
] satisfies { value: EditMode; label: string }[];

const state = getConditionPropertyAtom('editMode');

const EditModeForm: FC = () => {
  const [editMode, setEditMode] = useAtom(state);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setEditMode(e.target.value as EditMode);
  };

  return (
    <div style={{ marginTop: '12px' }}>
      <TextField
        label={t('config.app.form.editMode.label')}
        select
        variant='outlined'
        color='primary'
        value={editMode}
        onChange={onChange}
        sx={{ width: '170px' }}
      >
        {EDIT_MODES.map(({ value, label }) => (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        ))}
      </TextField>
    </div>
  );
};

export default EditModeForm;
