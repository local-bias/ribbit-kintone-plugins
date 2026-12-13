import { isGuestSpace } from '@konomi-app/kintone-utilities';
import { Alert, AppCombobox, Button, FormSection, Stack } from '@repo/design-system';
import { currentAppIdAtom } from '@repo/jotai';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { PlugZap } from 'lucide-react';
import { checkAppAtom, checkResultAtom } from '@/config/states/connection';
import { kintoneAppsAtom } from '@/config/states/kintone';
import { commonPropertyAtoms } from '@/config/states/plugin';
import { GUEST_SPACE_ID, isDev, LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';
import { AsyncFormField } from './async-form-field';

function AssetAppSelect() {
  const apps = useAtomValue(kintoneAppsAtom);
  const [assetAppId, setAssetAppId] = useAtom(commonPropertyAtoms.assetAppId);
  const setAssetAppSpaceId = useSetAtom(commonPropertyAtoms.assetAppSpaceId);

  /** ゲストスペースのアプリなら、REST APIの呼び出しに使うゲストスペースIDも記録する */
  const handleChange = async (appId: string) => {
    setAssetAppId(appId);
    const app = apps.find((candidate) => candidate.appId === appId);
    let guestSpaceId = '';
    try {
      guestSpaceId = app?.spaceId && (await isGuestSpace(appId)) ? app.spaceId : '';
    } catch (error) {
      if (isDev) {
        console.warn('[ai-customize] Failed to detect guest space', error);
      }
    }
    setAssetAppSpaceId(guestSpaceId);
  };

  return (
    <AppCombobox
      apps={apps}
      value={assetAppId}
      onChange={(appId) => void handleChange(appId)}
      label={t('config.assetApp.label')}
      placeholder={t('config.assetApp.placeholder')}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='lg'
    />
  );
}

function AssetAppWarnings() {
  const currentAppId = useAtomValue(currentAppIdAtom);
  const assetAppId = useAtomValue(commonPropertyAtoms.assetAppId);
  const assetAppSpaceId = useAtomValue(commonPropertyAtoms.assetAppSpaceId);
  if (assetAppId === '') {
    return null;
  }
  const isSelf = assetAppId === String(currentAppId);
  const isGuestMismatch = assetAppSpaceId !== (GUEST_SPACE_ID ?? '');
  return (
    <>
      {isSelf && <Alert tone='warning'>{t('config.assetApp.selfWarning')}</Alert>}
      {isGuestMismatch && <Alert tone='warning'>{t('config.assetApp.guestWarning')}</Alert>}
    </>
  );
}

export default function AssetAppSection() {
  const check = useSetAtom(checkAppAtom);
  const result = useAtomValue(checkResultAtom);
  const busy = result !== null && result.error === undefined;
  return (
    <FormSection title={t('config.assetApp.title')} description={t('config.assetApp.description')}>
      <Stack gap='md'>
        <AsyncFormField label={t('config.assetApp.label')}>
          <AssetAppSelect />
        </AsyncFormField>
        <AssetAppWarnings />
        <div>
          <Button
            variant='outline'
            size='sm'
            loading={busy}
            startIcon={<PlugZap className='size-4' strokeWidth={1.75} />}
            onClick={() => void check()}
          >
            {t(busy ? 'config.check.busy' : 'config.check.app')}
          </Button>
        </div>
        {result && !busy && (
          <Alert tone={result.error ? 'destructive' : 'success'}>
            {result.error ?? t('config.check.appSuccess')}
          </Alert>
        )}
      </Stack>
    </FormSection>
  );
}
