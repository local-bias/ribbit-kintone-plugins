import { AppCombobox, Skeleton, TextField } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';
import { kintoneAppsAtom } from '../../../states/kintone';
import { handleSrcAppChangeAtom, srcAppIdAtom } from '../../../states/plugin';

function SrcAppFormComponent() {
  const allApps = useAtomValue(kintoneAppsAtom);
  const srcAppId = useAtomValue(srcAppIdAtom);
  const onAppChange = useSetAtom(handleSrcAppChangeAtom);

  return (
    <AppCombobox
      apps={allApps}
      value={srcAppId}
      label={t('config.condition.srcAppId.label')}
      width='lg'
      onChange={(appId) => {
        void onAppChange(appId);
      }}
    />
  );
}

function SrcAppForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <TextField
          label={t('config.condition.srcAppId.label')}
          value=''
          readOnly
          width='lg'
          error={`アプリ情報の取得に失敗しました: ${error instanceof Error ? error.message : String(error)}`}
        />
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SrcAppFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SrcAppForm;
