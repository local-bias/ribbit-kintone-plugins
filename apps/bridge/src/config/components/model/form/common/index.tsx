import { FormDescription, FormSection, Stack, Switch, Tooltip } from '@repo/design-system';
import { type PrimitiveAtom, useAtom, useAtomValue } from 'jotai';
import type { FC } from 'react';
import { bridgeEdition } from '#edition';
import {
  getCommonPropertyState,
  isBulkBridgeEnabledAtom,
  isBulkBridgeUserControlEnabledAtom,
} from '@/config/states/plugin';
import { t } from '@/lib/i18n';
import BulkBridgeUsersForm from './form-bulk-bridge-users';

const showResultAtom = getCommonPropertyState('showResult');

function BoundSwitch({
  atom,
  label,
  disabled,
}: {
  atom: PrimitiveAtom<boolean>;
  label: string;
  disabled?: boolean;
}) {
  const [checked, setChecked] = useAtom(atom);
  return (
    <Switch checked={checked} onCheckedChange={setChecked} label={label} disabled={disabled} />
  );
}

const BulkBridgeSection: FC = () => {
  const isBulkBridgeEnabled = useAtomValue(isBulkBridgeEnabledAtom);
  const isBulkBridgeUserControlEnabled = useAtomValue(isBulkBridgeUserControlEnabledAtom);

  if (!bridgeEdition.features.bulkBridge) {
    return (
      <FormSection
        title={t('config.common.bulkBridge.title')}
        description={t('config.common.bulkBridge.description')}
      >
        <Stack gap='md'>
          <div>
            <Tooltip content={t('common.config.plusOnly')}>
              <span className='inline-flex'>
                <Switch
                  checked={false}
                  disabled
                  onCheckedChange={() => undefined}
                  label={t('config.common.isBulkBridgeEnabled.label')}
                />
              </span>
            </Tooltip>
          </div>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>
              {t('config.common.isBulkBridgeUserControlEnabled.title')}
            </h3>
            <FormDescription>
              {t('config.common.isBulkBridgeUserControlEnabled.description')}
            </FormDescription>
            <div>
              <Tooltip content={t('common.config.plusOnly')}>
                <span className='inline-flex'>
                  <Switch
                    checked={false}
                    disabled
                    onCheckedChange={() => undefined}
                    label={t('config.common.isBulkBridgeUserControlEnabled.label')}
                  />
                </span>
              </Tooltip>
            </div>
          </Stack>
          <Stack gap='xs'>
            <h3 className='m-0 text-md font-semibold text-fg'>
              {t('config.common.bulkBridgeUsers.title')}
            </h3>
            <FormDescription>{t('config.common.bulkBridgeUsers.description')}</FormDescription>
            <BulkBridgeUsersForm />
          </Stack>
        </Stack>
      </FormSection>
    );
  }

  return (
    <FormSection
      title={t('config.common.bulkBridge.title')}
      description={t('config.common.bulkBridge.description')}
    >
      <Stack gap='md'>
        <div>
          <BoundSwitch
            atom={isBulkBridgeEnabledAtom}
            label={t('config.common.isBulkBridgeEnabled.label')}
          />
        </div>
        {isBulkBridgeEnabled && (
          <div className='ml-4 border-l border-border pl-4'>
            <Stack gap='md'>
              <Stack gap='xs'>
                <h3 className='m-0 text-md font-semibold text-fg'>
                  {t('config.common.isBulkBridgeUserControlEnabled.title')}
                </h3>
                <FormDescription>
                  {t('config.common.isBulkBridgeUserControlEnabled.description')}
                </FormDescription>
                <BoundSwitch
                  atom={isBulkBridgeUserControlEnabledAtom}
                  label={t('config.common.isBulkBridgeUserControlEnabled.label')}
                />
              </Stack>
              {isBulkBridgeUserControlEnabled && (
                <div className='ml-4 border-l border-border pl-4'>
                  <Stack gap='xs'>
                    <h3 className='m-0 text-md font-semibold text-fg'>
                      {t('config.common.bulkBridgeUsers.title')}
                    </h3>
                    <FormDescription>
                      {t('config.common.bulkBridgeUsers.description')}
                    </FormDescription>
                    <BulkBridgeUsersForm />
                  </Stack>
                </div>
              )}
            </Stack>
          </div>
        )}
      </Stack>
    </FormSection>
  );
};

const Component: FC = () => (
  <Stack gap='lg'>
    <FormSection
      title={t('config.common.showResult.title')}
      description={t('config.common.showResult.description')}
    >
      <BoundSwitch atom={showResultAtom} label={t('config.common.showResult.label')} />
    </FormSection>
    <BulkBridgeSection />
  </Stack>
);

export default Component;
