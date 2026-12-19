import { FormSection, Radio, RadioGroup } from '@repo/design-system';
import { useAtom } from 'jotai';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { RestoreMode } from '@/schema/plugin-config';

const restoreModeAtom = getConditionPropertyAtom('restoreMode');

export default function RestoreModeSection() {
  const [restoreMode, setRestoreMode] = useAtom(restoreModeAtom);

  return (
    <FormSection
      title={t('config.section.restore.title')}
      description={t('config.section.restore.description')}
    >
      <div className='flex flex-col gap-2'>
        <span className='text-sm font-medium text-fg'>{t('config.field.restoreMode.label')}</span>
        <RadioGroup
          value={restoreMode}
          onValueChange={(value) => setRestoreMode(value as RestoreMode)}
          aria-label={t('config.field.restoreMode.label')}
        >
          <Radio value='banner' label={t('config.field.restoreMode.banner')} />
          <Radio value='dialog' label={t('config.field.restoreMode.dialog')} />
          <Radio value='auto' label={t('config.field.restoreMode.auto')} />
        </RadioGroup>
      </div>
    </FormSection>
  );
}
