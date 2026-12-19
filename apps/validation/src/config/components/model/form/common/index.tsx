import { FormSection, Stack, SwitchRow, TextField } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import {
  csvImportButtonLabelAtom,
  csvImportEnabledAtom,
  recordErrorHeadingAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const CommonSettings: FC = () => {
  const [recordErrorHeading, setRecordErrorHeading] = useAtom(recordErrorHeadingAtom);
  const [csvImportEnabled, setCsvImportEnabled] = useAtom(csvImportEnabledAtom);
  const [csvImportButtonLabel, setCsvImportButtonLabel] = useAtom(csvImportButtonLabelAtom);

  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <FormSection
          title={t('config.common.recordErrorHeading.title')}
          description={t('config.common.recordErrorHeading.description')}
        >
          <TextField
            label={t('config.common.recordErrorHeading.title')}
            value={recordErrorHeading}
            placeholder={t('desktop.error.recordHeading')}
            width='full'
            onChange={(e) => setRecordErrorHeading(e.target.value)}
          />
        </FormSection>
        <FormSection
          title={t('config.common.csvImport.title')}
          description={t('config.common.csvImport.description')}
        >
          <SwitchRow
            label={t('config.common.csvImport.label')}
            checked={csvImportEnabled}
            onCheckedChange={setCsvImportEnabled}
          />
        </FormSection>
        {csvImportEnabled && (
          <FormSection
            title={t('config.common.csvImport.buttonLabel.title')}
            description={t('config.common.csvImport.buttonLabel.description')}
          >
            <TextField
              label={t('config.common.csvImport.buttonLabel.title')}
              value={csvImportButtonLabel}
              placeholder={t('csv.button.defaultLabel')}
              width='md'
              onChange={(e) => setCsvImportButtonLabel(e.target.value)}
            />
          </FormSection>
        )}
      </Stack>
    </div>
  );
};

export default CommonSettings;
