import { Alert, AppCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { LANGUAGE } from '@/lib/global';
import { kintoneAppsAtom } from '../../../states/kintone';
import { handleSrcAppChangeAtom, srcAppIdAtom } from '../../../states/plugin';

const appLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

function SrcAppFormComponent() {
  const allApps = useAtomValue(kintoneAppsAtom);
  const srcAppId = useAtomValue(srcAppIdAtom);
  const onAppChange = useSetAtom(handleSrcAppChangeAtom);

  return (
    <AppCombobox
      apps={allApps}
      value={srcAppId}
      label='対象アプリ'
      lang={appLang}
      width='lg'
      onChange={(appId) => onAppChange(appId)}
    />
  );
}

function SrcAppForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <Alert tone='destructive'>
          アプリ情報の取得に失敗しました: {error instanceof Error ? error.message : String(error)}
        </Alert>
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SrcAppFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SrcAppForm;
