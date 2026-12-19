import { FormSection, NumberField } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import {
  DEFAULT_MAX_DRAFTS,
  DEFAULT_RETENTION_DAYS,
  MAX_DRAFTS_MAX,
  MAX_DRAFTS_MIN,
  RETENTION_DAYS_MAX,
  RETENTION_DAYS_MIN,
} from '@/schema/plugin-config';

const retentionDaysAtom = getConditionPropertyAtom('retentionDays');
const maxDraftsPerAppAtom = getConditionPropertyAtom('maxDraftsPerApp');

export default function RetentionSection() {
  const [retentionDays, setRetentionDays] = useAtom(retentionDaysAtom);
  const [maxDraftsPerApp, setMaxDraftsPerApp] = useAtom(maxDraftsPerAppAtom);

  return (
    <FormSection
      title={t('config.section.retention.title')}
      description={t('config.section.retention.description')}
    >
      <NumberField
        label={t('config.field.retentionDays.label')}
        helperText={t('config.field.retentionDays.helper')}
        value={retentionDays}
        onValueChange={setRetentionDays}
        min={RETENTION_DAYS_MIN}
        max={RETENTION_DAYS_MAX}
        step={1}
        allowDecimal={false}
        emptyFallback={DEFAULT_RETENTION_DAYS}
        width='md'
      />
      <NumberField
        label={t('config.field.maxDraftsPerApp.label')}
        helperText={t('config.field.maxDraftsPerApp.helper')}
        value={maxDraftsPerApp}
        onValueChange={setMaxDraftsPerApp}
        min={MAX_DRAFTS_MIN}
        max={MAX_DRAFTS_MAX}
        step={1}
        allowDecimal={false}
        emptyFallback={DEFAULT_MAX_DRAFTS}
        width='md'
      />
    </FormSection>
  );
}
