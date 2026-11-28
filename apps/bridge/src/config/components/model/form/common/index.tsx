import { bridgeEdition } from '#edition';
import { JotaiSwitch, JotaiTogglePanel } from '@konomi-app/kintone-utilities-jotai';
import { Tooltip } from '@mui/material';
import { PluginFormDescription, PluginFormSection, PluginFormTitle } from '@repo/kintone-react';
import type { FC } from 'react';
import {
  getCommonPropertyState,
  isBulkBridgeEnabledAtom,
  isBulkBridgeUserControlEnabledAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import BulkBridgeUsersForm from './form-bulk-bridge-users';

const BulkBridgeSection: FC = () => {
  if (!bridgeEdition.features.bulkBridge) {
    return (
      <PluginFormSection>
        <PluginFormTitle>{t('config.common.bulkBridge.title')}</PluginFormTitle>
        <PluginFormDescription last>
          {t('config.common.bulkBridge.description')}
        </PluginFormDescription>
        <Tooltip title={t('common.config.plusOnly')}>
          <div>
            <JotaiSwitch
              atom={isBulkBridgeEnabledAtom}
              label={t('config.common.isBulkBridgeEnabled.label')}
              disabled
            />
          </div>
        </Tooltip>
        <PluginFormSection>
          <h3 className='text-base font-bold'>
            {t('config.common.isBulkBridgeUserControlEnabled.title')}
          </h3>
          <PluginFormDescription last>
            {t('config.common.isBulkBridgeUserControlEnabled.description')}
          </PluginFormDescription>
          <Tooltip title={t('common.config.plusOnly')}>
            <div>
              <JotaiSwitch
                atom={isBulkBridgeUserControlEnabledAtom}
                label={t('config.common.isBulkBridgeUserControlEnabled.label')}
                disabled
              />
            </div>
          </Tooltip>
        </PluginFormSection>
        <PluginFormSection>
          <h3 className='text-base font-bold'>{t('config.common.bulkBridgeUsers.title')}</h3>
          <PluginFormDescription last>
            {t('config.common.bulkBridgeUsers.description')}
          </PluginFormDescription>
          <BulkBridgeUsersForm />
        </PluginFormSection>
      </PluginFormSection>
    );
  }

  return (
    <PluginFormSection>
      <PluginFormTitle>{t('config.common.bulkBridge.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.common.bulkBridge.description')}
      </PluginFormDescription>
      <div>
        <JotaiSwitch
          atom={isBulkBridgeEnabledAtom}
          label={t('config.common.isBulkBridgeEnabled.label')}
        />
      </div>
      <JotaiTogglePanel className='px-4 py-2 ml-4 mt-2 border-l' atom={isBulkBridgeEnabledAtom}>
        <PluginFormSection>
          <h3 className='text-base font-bold'>
            {t('config.common.isBulkBridgeUserControlEnabled.title')}
          </h3>
          <PluginFormDescription last>
            {t('config.common.isBulkBridgeUserControlEnabled.description')}
          </PluginFormDescription>
          <JotaiSwitch
            atom={isBulkBridgeUserControlEnabledAtom}
            label={t('config.common.isBulkBridgeUserControlEnabled.label')}
          />
        </PluginFormSection>
        <JotaiTogglePanel
          className='px-4 py-2 ml-4 mt-2 border-l'
          atom={isBulkBridgeUserControlEnabledAtom}
        >
          <PluginFormSection>
            <h3 className='text-base font-bold'>{t('config.common.bulkBridgeUsers.title')}</h3>
            <PluginFormDescription last>
              {t('config.common.bulkBridgeUsers.description')}
            </PluginFormDescription>
            <BulkBridgeUsersForm />
          </PluginFormSection>
        </JotaiTogglePanel>
      </JotaiTogglePanel>
    </PluginFormSection>
  );
};

const Component: FC = () => (
  <div className='p-4'>
    <PluginFormSection>
      <PluginFormTitle>{t('config.common.showResult.title')}</PluginFormTitle>
      <PluginFormDescription last>
        {t('config.common.showResult.description')}
      </PluginFormDescription>
      <JotaiSwitch
        atom={getCommonPropertyState('showResult')}
        label={t('config.common.showResult.label')}
      />
    </PluginFormSection>
    <BulkBridgeSection />
  </div>
);

export default Component;
