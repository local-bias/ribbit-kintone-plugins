import { JotaiRadio, JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { ReuseMode } from '@/schema/plugin-config';

const enableOnCreateAtom = getConditionPropertyAtom('enableOnCreate');
const enableOnEditAtom = getConditionPropertyAtom('enableOnEdit');
const enableOnMobileAtom = getConditionPropertyAtom('enableOnMobile');
const reuseModeAtom = getConditionPropertyAtom('reuseMode');

const reuseOptions: { label: string; value: ReuseMode }[] = [
  { value: 'ignore', label: t('config.field.reuseMode.ignore') },
  { value: 'separate', label: t('config.field.reuseMode.separate') },
];

export default function TargetScreensSection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.screens.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.screens.description')}</PluginFormDescription>
      <div className='flex flex-col gap-3'>
        <JotaiSwitch atom={enableOnCreateAtom} label={t('config.field.enableOnCreate.label')} />
        <JotaiSwitch atom={enableOnEditAtom} label={t('config.field.enableOnEdit.label')} />
        <JotaiSwitch atom={enableOnMobileAtom} label={t('config.field.enableOnMobile.label')} />
        <div className='pt-2'>
          <JotaiRadio<ReuseMode>
            atom={reuseModeAtom}
            label={t('config.field.reuseMode.label')}
            options={reuseOptions}
            width={560}
          />
        </div>
      </div>
    </PluginFormSection>
  );
}
