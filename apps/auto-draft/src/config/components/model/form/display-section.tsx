import { JotaiSwitch } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const showStatusBarAtom = getConditionPropertyAtom('showStatusBar');
const showIndexBadgeAtom = getConditionPropertyAtom('showIndexBadge');

export default function DisplaySection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.display.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.display.description')}</PluginFormDescription>
      <div className='flex flex-col gap-2'>
        <JotaiSwitch atom={showStatusBarAtom} label={t('config.field.showStatusBar.label')} />
        <JotaiSwitch atom={showIndexBadgeAtom} label={t('config.field.showIndexBadge.label')} />
      </div>
    </PluginFormSection>
  );
}
