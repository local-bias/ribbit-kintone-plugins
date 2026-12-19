import { FormSection, Stack, SwitchRow } from '@repo/design-system';
import { useAtom } from 'jotai';
import {
  conditionEnableFactCheckAtom,
  conditionEnableFactCheckLogAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';

export default function FactCheckToggle() {
  const [enableFactCheck, setEnableFactCheck] = useAtom(conditionEnableFactCheckAtom);
  const [enableFactCheckLog, setEnableFactCheckLog] = useAtom(conditionEnableFactCheckLogAtom);

  return (
    <FormSection title={t('factCheck.label')} description={t('factCheck.enable.custom')}>
      <Stack gap='sm'>
        <SwitchRow
          label={t('factCheck.label')}
          checked={enableFactCheck}
          onCheckedChange={setEnableFactCheck}
        />
        {enableFactCheck && (
          <SwitchRow
            label={t('factCheck.enableLog')}
            description={t('factCheck.enableLog.description')}
            checked={enableFactCheckLog}
            onCheckedChange={setEnableFactCheckLog}
          />
        )}
      </Stack>
    </FormSection>
  );
}
