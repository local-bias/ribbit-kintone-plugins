import { SelectField, Stack, TextField } from '@repo/design-system';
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

  const options = SAVE_MODE_LIST.map((mode) => ({
    value: mode,
    label: mode === 'append' ? t('config.form.saveMode.append') : t('config.form.saveMode.replace'),
  }));

  return (
    <Stack gap='md'>
      <SelectField
        label={t('config.form.saveMode.label')}
        value={saveMode}
        width='lg'
        options={options}
        onChange={(e) => setSaveMode(e.target.value as SaveMode)}
      />

      <TextField
        label={t('config.form.fileNamePrefix.label')}
        value={fileNamePrefix}
        onChange={(e) => setFileNamePrefix(e.target.value)}
        helperText={t('config.form.fileNamePrefix.helper')}
        width='lg'
      />
    </Stack>
  );
};

export default SaveModeForm;
