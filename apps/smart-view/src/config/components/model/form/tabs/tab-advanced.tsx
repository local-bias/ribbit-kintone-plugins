import { FormSection, Stack, Switch } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const isOpenInNewTabAtom = getConditionPropertyAtom('isOpenInNewTab');
const isRecordCacheEnabledAtom = getConditionPropertyAtom('isRecordCacheEnabled');

const Component: FC = () => {
  const [isOpenInNewTab, setIsOpenInNewTab] = useAtom(isOpenInNewTabAtom);
  const [isRecordCacheEnabled, setIsRecordCacheEnabled] = useAtom(isRecordCacheEnabledAtom);

  return (
    <Stack gap='md'>
      <FormSection title={t('config.app.form.pageTransition.title')}>
        <Switch
          checked={isOpenInNewTab}
          onCheckedChange={setIsOpenInNewTab}
          label={t('config.app.form.isOpenInNewTab.label')}
        />
      </FormSection>
      <FormSection
        title={t('config.app.form.recordCache.title')}
        description={t('config.app.form.recordCache.description')}
      >
        <Switch
          checked={isRecordCacheEnabled}
          onCheckedChange={setIsRecordCacheEnabled}
          label={t('config.app.form.isRecordCacheEnabled.label')}
        />
      </FormSection>
    </Stack>
  );
};

export default Component;
