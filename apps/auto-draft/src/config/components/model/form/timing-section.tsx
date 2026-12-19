import { FormSection, NumberField, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import {
  AUTO_SAVE_INTERVAL_MAX_SEC,
  AUTO_SAVE_INTERVAL_MIN_SEC,
  DEFAULT_AUTO_SAVE_INTERVAL_SEC,
} from '@/schema/plugin-config';

const autoSaveIntervalSecondsAtom = getConditionPropertyAtom('autoSaveIntervalSeconds');
const enableDebounceSaveAtom = getConditionPropertyAtom('enableDebounceSave');
const enableVisibilitySaveAtom = getConditionPropertyAtom('enableVisibilitySave');

export default function TimingSection() {
  const [autoSaveIntervalSeconds, setAutoSaveIntervalSeconds] = useAtom(
    autoSaveIntervalSecondsAtom
  );
  const [enableDebounceSave, setEnableDebounceSave] = useAtom(enableDebounceSaveAtom);
  const [enableVisibilitySave, setEnableVisibilitySave] = useAtom(enableVisibilitySaveAtom);

  return (
    <FormSection
      title={t('config.section.timing.title')}
      description={t('config.section.timing.description')}
    >
      <NumberField
        label={t('config.field.autoSaveIntervalSeconds.label')}
        helperText={t('config.field.autoSaveIntervalSeconds.helper')}
        value={autoSaveIntervalSeconds}
        onValueChange={setAutoSaveIntervalSeconds}
        min={AUTO_SAVE_INTERVAL_MIN_SEC}
        max={AUTO_SAVE_INTERVAL_MAX_SEC}
        step={1}
        allowDecimal={false}
        emptyFallback={DEFAULT_AUTO_SAVE_INTERVAL_SEC}
        width='md'
      />
      <div className='flex flex-col gap-3'>
        <SwitchRow
          checked={enableDebounceSave}
          onCheckedChange={setEnableDebounceSave}
          label={t('config.field.enableDebounceSave.label')}
        />
        <SwitchRow
          checked={enableVisibilitySave}
          onCheckedChange={setEnableVisibilitySave}
          label={t('config.field.enableVisibilitySave.label')}
        />
      </div>
    </FormSection>
  );
}
