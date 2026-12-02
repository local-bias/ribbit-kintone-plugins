import { JotaiRadio } from '@repo/jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import type { RestoreMode } from '@/schema/plugin-config';

const restoreModeAtom = getConditionPropertyAtom('restoreMode');

const restoreOptions: { label: string; value: RestoreMode }[] = [
  { value: 'banner', label: t('config.field.restoreMode.banner') },
  { value: 'dialog', label: t('config.field.restoreMode.dialog') },
  { value: 'auto', label: t('config.field.restoreMode.auto') },
];

export default function RestoreModeSection() {
  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.section.restore.title')}</PluginFormTitle>
      <PluginFormDescription last>{t('config.section.restore.description')}</PluginFormDescription>
      <JotaiRadio<RestoreMode>
        atom={restoreModeAtom}
        label={t('config.field.restoreMode.label')}
        options={restoreOptions}
        width={560}
      />
    </PluginFormSection>
  );
}
