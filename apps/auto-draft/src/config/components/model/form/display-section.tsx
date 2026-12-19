import { FormSection, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const showStatusBarAtom = getConditionPropertyAtom('showStatusBar');
const showIndexBadgeAtom = getConditionPropertyAtom('showIndexBadge');

export default function DisplaySection() {
  const [showStatusBar, setShowStatusBar] = useAtom(showStatusBarAtom);
  const [showIndexBadge, setShowIndexBadge] = useAtom(showIndexBadgeAtom);

  return (
    <FormSection
      title={t('config.section.display.title')}
      description={t('config.section.display.description')}
    >
      <div className='flex flex-col gap-3'>
        <SwitchRow
          checked={showStatusBar}
          onCheckedChange={setShowStatusBar}
          label={t('config.field.showStatusBar.label')}
        />
        <SwitchRow
          checked={showIndexBadge}
          onCheckedChange={setShowIndexBadge}
          label={t('config.field.showIndexBadge.label')}
        />
      </div>
    </FormSection>
  );
}
