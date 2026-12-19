import { FormSection, SelectField, Stack, SwitchRow, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import {
  commonSettingsShownAtom,
  idRegenerateButtonLabelAtom,
  isBulkRegenerateButtonLimitedAtom,
  isBulkRegenerateButtonShownAtom,
  isFieldDisabledAtom,
  isIDRegenerateButtonShownAtom,
  modeAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { PluginCondition } from '@/lib/plugin';
import CommonSettings from './common';
import DeleteButton from './condition-delete-button';
import BulkRegenerateButtonShownUsersForm from './form-bulk-regenerate-button-shown-users';
import CustomIDRulesForm from './form-custom-rules';
import FieldsForm from './form-fields';
import IdRegenerateButtonShownEventsForm from './form-id-regenerate-button-shown-events';
import IdRegenerateButtonSpaceIdForm from './form-id-regenerate-button-space-id';
import Preview from './preview';

const MODE_OPTIONS = [
  { label: 'nanoid', value: 'nanoid' },
  { label: 'uuid', value: 'uuid' },
  { label: 'ランダム', value: 'random' },
  { label: 'カスタム', value: 'custom' },
];

const FormContent: FC = () => {
  const [mode, setMode] = useAtom(modeAtom);
  const [isFieldDisabled, setIsFieldDisabled] = useAtom(isFieldDisabledAtom);
  const [isIDRegenerateButtonShown, setIsIDRegenerateButtonShown] = useAtom(
    isIDRegenerateButtonShownAtom
  );
  const [idRegenerateButtonLabel, setIdRegenerateButtonLabel] = useAtom(
    idRegenerateButtonLabelAtom
  );
  const [isBulkRegenerateButtonShown, setIsBulkRegenerateButtonShown] = useAtom(
    isBulkRegenerateButtonShownAtom
  );
  const [isBulkRegenerateButtonLimited, setIsBulkRegenerateButtonLimited] = useAtom(
    isBulkRegenerateButtonLimitedAtom
  );

  return (
    <div className='p-4 sm:p-6'>
      <Stack gap='none'>
        <FormSection
          title={t('config.condition.fieldCode.title')}
          description={t('config.condition.fieldCode.description')}
        >
          <FieldsForm />
        </FormSection>

        <FormSection
          title={t('config.condition.isFieldDisabled.title')}
          description={t('config.condition.isFieldDisabled.description')}
        >
          <SwitchRow
            label={t('config.condition.isFieldDisabled.label')}
            checked={isFieldDisabled}
            onCheckedChange={setIsFieldDisabled}
          />
        </FormSection>

        <FormSection
          title={t('config.condition.mode.title')}
          description={t('config.condition.mode.description')}
        >
          <SelectField
            label={t('config.condition.mode.label')}
            options={MODE_OPTIONS}
            value={mode}
            width='sm'
            onChange={(e) => setMode(e.target.value as PluginCondition['mode'])}
          />
        </FormSection>

        <CustomIDRulesForm />

        <FormSection
          title={t('config.condition.isIDRegenerateButtonShown.title')}
          description={t('config.condition.isIDRegenerateButtonShown.description')}
        >
          <Stack gap='md'>
            <SwitchRow
              label={t('config.condition.isIDRegenerateButtonShown.label')}
              checked={isIDRegenerateButtonShown}
              onCheckedChange={setIsIDRegenerateButtonShown}
            />
            {isIDRegenerateButtonShown && (
              <div className='ml-4 border-l border-border pl-4'>
                <Stack gap='lg'>
                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>
                      {t('config.condition.idRegenerateButtonSpaceId.title')}
                    </h3>
                    <p className='m-0 text-sm text-fg-muted'>
                      {t('config.condition.idRegenerateButtonSpaceId.description')}
                    </p>
                    <IdRegenerateButtonSpaceIdForm />
                  </Stack>

                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>
                      {t('config.condition.idRegenerateButtonLabel.title')}
                    </h3>
                    <p className='m-0 text-sm text-fg-muted'>
                      {t('config.condition.idRegenerateButtonLabel.description')}
                    </p>
                    <TextField
                      label={t('config.condition.idRegenerateButtonLabel.label')}
                      placeholder={t('config.condition.idRegenerateButtonLabel.placeholder')}
                      value={idRegenerateButtonLabel}
                      width='sm'
                      onChange={(e) => setIdRegenerateButtonLabel(e.target.value)}
                    />
                  </Stack>

                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>
                      {t('config.condition.idRegenerateButtonShownEvents.title')}
                    </h3>
                    <p className='m-0 text-sm text-fg-muted'>
                      {t('config.condition.idRegenerateButtonShownEvents.description')}
                    </p>
                    <IdRegenerateButtonShownEventsForm />
                  </Stack>
                </Stack>
              </div>
            )}
          </Stack>
        </FormSection>

        <FormSection
          title={t('config.condition.isBulkRegenerateButtonShown.title')}
          description={t('config.condition.isBulkRegenerateButtonShown.description')}
        >
          <Stack gap='md'>
            <SwitchRow
              label={t('config.condition.isBulkRegenerateButtonShown.label')}
              checked={isBulkRegenerateButtonShown}
              onCheckedChange={setIsBulkRegenerateButtonShown}
            />
            {isBulkRegenerateButtonShown && (
              <div className='ml-4 border-l border-border pl-4'>
                <Stack gap='md'>
                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>
                      {t('config.condition.isBulkRegenerateButtonLimited.title')}
                    </h3>
                    <p className='m-0 text-sm text-fg-muted'>
                      {t('config.condition.isBulkRegenerateButtonLimited.description')}
                    </p>
                    <SwitchRow
                      label={t('config.condition.isBulkRegenerateButtonLimited.label')}
                      checked={isBulkRegenerateButtonLimited}
                      onCheckedChange={setIsBulkRegenerateButtonLimited}
                    />
                  </Stack>

                  {isBulkRegenerateButtonLimited && (
                    <div className='ml-4 border-l border-border pl-4'>
                      <Stack gap='xs'>
                        <h3 className='m-0 text-md font-semibold text-fg'>
                          {t('config.condition.bulkRegenerateButtonShownUsers.title')}
                        </h3>
                        <p className='m-0 text-sm text-fg-muted'>
                          {t('config.condition.bulkRegenerateButtonShownUsers.description')}
                        </p>
                        <BulkRegenerateButtonShownUsersForm />
                      </Stack>
                    </div>
                  )}
                </Stack>
              </div>
            )}
          </Stack>
        </FormSection>

        <FormSection
          title={t('config.condition.preview.title')}
          description={t('config.condition.preview.description')}
        >
          <Preview />
        </FormSection>
      </Stack>

      <div className='mt-6'>
        <DeleteButton />
      </div>
    </div>
  );
};

const FormContainer: FC = () => {
  const commonSettingsShown = useAtomValue(commonSettingsShownAtom);
  return commonSettingsShown ? <CommonSettings /> : <FormContent />;
};

export default FormContainer;
