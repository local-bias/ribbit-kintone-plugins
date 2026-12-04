import { MenuItem, TextField } from '@mui/material';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { SAVE_MODE_LIST, type SaveMode } from '@/schema/image';

const saveModeAtom = getConditionPropertyAtom('saveMode');
const fileNamePrefixAtom = getConditionPropertyAtom('fileNamePrefix');

const SaveModeForm: FC = () => {
  const [saveMode, setSaveMode] = useAtom(saveModeAtom);
  const [fileNamePrefix, setFileNamePrefix] = useAtom(fileNamePrefixAtom);

  return (
    <div className='flex flex-col gap-4'>
      <TextField
        select
        label={t('config.form.saveMode.label')}
        value={saveMode}
        onChange={(e) => setSaveMode(e.target.value as SaveMode)}
        sx={{ width: 380, maxWidth: '100%' }}
      >
        {SAVE_MODE_LIST.map((mode) => (
          <MenuItem key={mode} value={mode}>
            {mode === 'append'
              ? t('config.form.saveMode.append')
              : t('config.form.saveMode.replace')}
          </MenuItem>
        ))}
      </TextField>

      <TextField
        label={t('config.form.fileNamePrefix.label')}
        value={fileNamePrefix}
        onChange={(e) => setFileNamePrefix(e.target.value)}
        helperText={t('config.form.fileNamePrefix.helper')}
        sx={{ width: 380, maxWidth: '100%' }}
      />
    </div>
  );
};

export default SaveModeForm;
