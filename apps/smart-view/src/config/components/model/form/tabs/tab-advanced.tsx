import { JotaiSwitch } from '@konomi-app/kintone-utilities-jotai';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { t } from '@/lib/i18n';

const Component: FC = () => {
  return (
    <>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.pageTransition.title')}</PluginFormTitle>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isOpenInNewTab')}
          label={t('config.app.form.isOpenInNewTab.label')}
        />
      </PluginFormSection>
      <PluginFormSection>
        <PluginFormTitle>{t('config.app.form.recordCache.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.app.form.recordCache.description')}
        </PluginFormDescription>
        <JotaiSwitch
          atom={getConditionPropertyAtom('isRecordCacheEnabled')}
          label={t('config.app.form.isRecordCacheEnabled.label')}
        />
      </PluginFormSection>
    </>
  );
};

export default Component;
