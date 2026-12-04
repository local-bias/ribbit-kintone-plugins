import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { Accordion, AccordionDetails, AccordionSummary, TextField } from '@mui/material';
import { JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { useAtom } from 'jotai';
import type { ChangeEventHandler } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import DeleteButton from './condition-delete-button';
import FileFieldSelectForm from './form-file-field';
import ImageFormatForm from './form-image-format';
import PadAppearanceForm from './form-pad-appearance';
import SaveModeForm from './form-save-mode';
import TargetSpaceSelectForm from './form-space-select';
import TargetEventsForm from './form-target-events';

const conditionMemoAtom = getConditionPropertyAtom('memo');
const hideVanillaFileFieldAtom = getConditionPropertyAtom('hideVanillaFileField');

export default function Form() {
  const [memo, setMemo] = useAtom(conditionMemoAtom);

  const onMemoChange: ChangeEventHandler<HTMLInputElement> = (event) => {
    setMemo(event.target.value);
  };

  return (
    <div className='p-4'>
      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.basic')}</PluginFormTitle>
        <PluginFormDescription last>{t('config.form.description.memo')}</PluginFormDescription>
        <TextField
          label={t('config.condition.memo.label')}
          value={memo}
          onChange={onMemoChange}
          sx={{ width: 350, maxWidth: '100%' }}
        />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.targetSpace')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.targetSpace')}
        </PluginFormDescription>
        <TargetSpaceSelectForm />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.targetFileField')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.targetFileField')}
        </PluginFormDescription>
        <FileFieldSelectForm />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.form.section.imageFormat')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.form.description.imageFormat')}
        </PluginFormDescription>
        <ImageFormatForm />
      </PluginFormSection>

      <Accordion sx={{ mt: 4 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          {t('config.form.section.advanced')}
        </AccordionSummary>
        <AccordionDetails>
          <PluginFormSection>
            <PluginFormTitle>{t('config.form.section.targetEvents')}</PluginFormTitle>
            <PluginFormDescription last>
              {t('config.form.description.targetEvents')}
            </PluginFormDescription>
            <TargetEventsForm />
          </PluginFormSection>

          <PluginFormSection>
            <PluginFormTitle>{t('config.form.section.saveMode')}</PluginFormTitle>
            <PluginFormDescription last>
              {t('config.form.description.saveMode')}
            </PluginFormDescription>
            <SaveModeForm />
          </PluginFormSection>

          <PluginFormSection>
            <PluginFormTitle>{t('config.form.section.padAppearance')}</PluginFormTitle>
            <PluginFormDescription last>
              {t('config.form.description.padAppearance')}
            </PluginFormDescription>
            <PadAppearanceForm />
          </PluginFormSection>

          <PluginFormSection>
            <PluginFormTitle>{t('config.form.section.hideVanillaFileField')}</PluginFormTitle>
            <PluginFormDescription last>
              {t('config.form.description.hideVanillaFileField')}
            </PluginFormDescription>
            <JotaiSwitch
              atom={hideVanillaFileFieldAtom}
              label={t('config.form.hideVanillaFileField.label')}
            />
          </PluginFormSection>
        </AccordionDetails>
      </Accordion>

      <DeleteButton />
    </div>
  );
}
