import { Alert, Button, Loader } from '@repo/design-system';
import { useSetAtom } from 'jotai';
import { RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';
import { reloadPanelAtom } from '../states/launcher';

export function PanelLoading() {
  return (
    <div className='flex flex-1 items-center justify-center p-6'>
      <Loader label={t('desktop.panel.loading')} />
    </div>
  );
}

/** 一覧を取得できなかったときに、案内と再試行を出します */
export function PanelErrorBoundary(props: { children: ReactNode }) {
  const reload = useSetAtom(reloadPanelAtom);
  return (
    <ErrorBoundary
      onReset={() => reload()}
      // 例外の中身は利用者の画面に出さず、コンソールにだけ出す(docs/05-runtime.md 3章)
      onError={(error) => console.error('[ai-customize]', error)}
      fallbackRender={({ resetErrorBoundary }) => (
        <div className='p-5'>
          <Alert
            tone='destructive'
            action={
              <Button
                variant='outline'
                size='sm'
                startIcon={<RefreshCw className='size-3.5' strokeWidth={1.75} />}
                onClick={resetErrorBoundary}
              >
                {t('desktop.panel.retry')}
              </Button>
            }
          >
            {t('desktop.panel.loadFailed')}
          </Alert>
        </div>
      )}
    >
      {props.children}
    </ErrorBoundary>
  );
}
