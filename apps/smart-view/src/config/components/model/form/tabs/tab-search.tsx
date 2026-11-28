import { JotaiSwitch } from '@konomi-app/kintone-utilities-jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import ExtractedInputsForm from '../form-extracted-inputs';

const Component: FC = () => {
  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.extractedInputs.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.extractedInputs.description')}
        </PluginFormDescription>
        <ExtractedInputsForm />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.fuzzySearch.title')}</PluginFormTitle>
        <div className='flex flex-col items-start'>
          <JotaiSwitch
            atom={getConditionPropertyAtom('isCaseSensitive')}
            label={t('config.app.form.isCaseSensitive.label')}
          />
          <JotaiSwitch
            atom={getConditionPropertyAtom('isKatakanaSensitive')}
            label={t('config.app.form.isKatakanaSensitive.label')}
          />
          <JotaiSwitch
            atom={getConditionPropertyAtom('isHankakuKatakanaSensitive')}
            label={t('config.app.form.isHankakuKatakanaSensitive.label')}
          />
          <JotaiSwitch
            atom={getConditionPropertyAtom('isZenkakuEisujiSensitive')}
            label={t('config.app.form.isZenkakuEisujiSensitive.label')}
          />
          <JotaiSwitch
            atom={getConditionPropertyAtom('isHebonSensitive')}
            label={t('config.app.form.isHebonSensitive.label')}
          />
        </div>
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.searchSettings.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.isAllFieldsSearchEnabled.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isAllFieldsSearchEnabled')}
          label={t('config.app.form.isAllFieldsSearchEnabled.label')}
        />
      </PluginFormSection>

      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.hiddenUntilSearched.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.hiddenUntilSearched.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isHiddenUntilSearched')}
          label={t('config.app.form.isHiddenUntilSearched.label')}
        />
      </PluginFormSection>
    </>
  );
};

export default Component;
