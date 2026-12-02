import { JotaiNumber } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import {
  MAX_DRAFTS_MAX,
  MAX_DRAFTS_MIN,
  RETENTION_DAYS_MAX,
  RETENTION_DAYS_MIN,
} from '@/schema/plugin-config';

const retentionDaysAtom = getConditionPropertyAtom('retentionDays');
const maxDraftsPerAppAtom = getConditionPropertyAtom('maxDraftsPerApp');

export default function RetentionSection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.retention.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.section.retention.description')}
      </PluginFormDescription>
      <div className='flex flex-col gap-4'>
        <JotaiNumber
          atom={retentionDaysAtom}
          label={t('config.field.retentionDays.label')}
          helperText={t('config.field.retentionDays.helper')}
          allowDecimal={false}
          allowNegative={false}
          width={320}
          inputProps={{
            min: RETENTION_DAYS_MIN,
            max: RETENTION_DAYS_MAX,
          }}
        />
        <JotaiNumber
          atom={maxDraftsPerAppAtom}
          label={t('config.field.maxDraftsPerApp.label')}
          helperText={t('config.field.maxDraftsPerApp.helper')}
          allowDecimal={false}
          allowNegative={false}
          width={360}
          inputProps={{
            min: MAX_DRAFTS_MIN,
            max: MAX_DRAFTS_MAX,
          }}
        />
      </div>
    </PluginFormSection>
  );
}
