import { JotaiNumber, JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import { AUTO_SAVE_INTERVAL_MAX_SEC, AUTO_SAVE_INTERVAL_MIN_SEC } from '@/schema/plugin-config';

const autoSaveIntervalSecondsAtom = getConditionPropertyAtom('autoSaveIntervalSeconds');
const enableDebounceSaveAtom = getConditionPropertyAtom('enableDebounceSave');
const enableVisibilitySaveAtom = getConditionPropertyAtom('enableVisibilitySave');

export default function TimingSection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.timing.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.timing.description')}</PluginFormDescription>
      <div className='flex flex-col gap-4'>
        <JotaiNumber
          atom={autoSaveIntervalSecondsAtom}
          label={t('config.field.autoSaveIntervalSeconds.label')}
          helperText={t('config.field.autoSaveIntervalSeconds.helper')}
          allowDecimal={false}
          allowNegative={false}
          width={320}
          inputProps={{
            min: AUTO_SAVE_INTERVAL_MIN_SEC,
            max: AUTO_SAVE_INTERVAL_MAX_SEC,
          }}
        />
        <div className='flex flex-col gap-2'>
          <JotaiSwitch
            atom={enableDebounceSaveAtom}
            label={t('config.field.enableDebounceSave.label')}
          />
          <JotaiSwitch
            atom={enableVisibilitySaveAtom}
            label={t('config.field.enableVisibilitySave.label')}
          />
        </div>
      </div>
    </PluginFormSection>
  );
}
