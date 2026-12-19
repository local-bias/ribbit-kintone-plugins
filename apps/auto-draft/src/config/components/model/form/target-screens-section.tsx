import { FormSection, Radio, RadioGroup, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ReuseMode } from '@/schema/plugin-config';

const enableOnCreateAtom = getConditionPropertyAtom('enableOnCreate');
const enableOnEditAtom = getConditionPropertyAtom('enableOnEdit');
const enableOnMobileAtom = getConditionPropertyAtom('enableOnMobile');
const reuseModeAtom = getConditionPropertyAtom('reuseMode');

export default function TargetScreensSection() {
  const [enableOnCreate, setEnableOnCreate] = useAtom(enableOnCreateAtom);
  const [enableOnEdit, setEnableOnEdit] = useAtom(enableOnEditAtom);
  const [enableOnMobile, setEnableOnMobile] = useAtom(enableOnMobileAtom);
  const [reuseMode, setReuseMode] = useAtom(reuseModeAtom);

  return (
    <FormSection
      title={t('config.section.screens.title')}
      description={t('config.section.screens.description')}
    >
      <div className='flex flex-col gap-3'>
        <SwitchRow
          checked={enableOnCreate}
          onCheckedChange={setEnableOnCreate}
          label={t('config.field.enableOnCreate.label')}
        />
        <SwitchRow
          checked={enableOnEdit}
          onCheckedChange={setEnableOnEdit}
          label={t('config.field.enableOnEdit.label')}
        />
        <SwitchRow
          checked={enableOnMobile}
          onCheckedChange={setEnableOnMobile}
          label={t('config.field.enableOnMobile.label')}
        />
      </div>
      <div className='flex flex-col gap-2 pt-2'>
        <span className='text-sm font-medium text-fg'>{t('config.field.reuseMode.label')}</span>
        <RadioGroup
          value={reuseMode}
          onValueChange={(value) => setReuseMode(value as ReuseMode)}
          aria-label={t('config.field.reuseMode.label')}
        >
          <Radio value='ignore' label={t('config.field.reuseMode.ignore')} />
          <Radio value='separate' label={t('config.field.reuseMode.separate')} />
        </RadioGroup>
      </div>
    </FormSection>
  );
}
