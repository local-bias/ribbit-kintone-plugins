import { FormSection, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import { conditionAllowHtmlOutputAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function HtmlOutputToggle() {
  const [allowHtmlOutput, setAllowHtmlOutput] = useAtom(conditionAllowHtmlOutputAtom);

  return (
    <FormSection title={t('htmlOutput.label')} description={t('htmlOutput.enable.description')}>
      <SwitchRow
        label={t('htmlOutput.label')}
        checked={allowHtmlOutput}
        onCheckedChange={setAllowHtmlOutput}
      />
    </FormSection>
  );
}
