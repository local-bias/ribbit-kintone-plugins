import { Alert, Button, LinkButton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { RefreshCw } from 'lucide-react';
import { buildNormalModeUrl } from '@/lib/browser-storage';
import { t } from '@/lib/i18n';
import { describeLoadError } from '../diagnostic-text';
import { pendingReloadIdsAtom, runtimeViewAtom } from '../states/launcher';

const reloadPage = () => location.reload();

/**
 * ドロワー上部に出す、このページの状態(セーフモード・読み込めなかった・再読み込みが必要)
 *
 * @see docs/05-runtime.md 2-1章・9章、docs/06-ui.md 5章
 */
export function StatusBanner() {
  const view = useAtomValue(runtimeViewAtom);
  const pendingReload = useAtomValue(pendingReloadIdsAtom);
  const reloadButton = (
    <Button
      variant='outline'
      size='sm'
      startIcon={<RefreshCw className='size-3.5' strokeWidth={1.75} />}
      onClick={reloadPage}
    >
      {t('desktop.panel.reload')}
    </Button>
  );

  if (view.phase === 'safe-mode') {
    return (
      <div className='shrink-0 border-b border-hairline'>
        <Alert
          tone='info'
          compact
          action={
            <LinkButton variant='outline' size='sm' href={buildNormalModeUrl(location.href)}>
              {t('desktop.notice.exitSafeMode')}
            </LinkButton>
          }
        >
          {t('desktop.notice.safeMode')}
        </Alert>
      </div>
    );
  }
  if (view.phase === 'failed' && view.loadError !== null) {
    return (
      <div className='shrink-0 border-b border-hairline'>
        <Alert tone='destructive' compact action={reloadButton}>
          {describeLoadError(view.loadError)}
        </Alert>
      </div>
    );
  }
  if (view.phase === 'timed-out') {
    return (
      <div className='shrink-0 border-b border-hairline'>
        <Alert tone='warning' compact action={reloadButton}>
          {t('desktop.notice.timeout')}
        </Alert>
      </div>
    );
  }
  if (pendingReload.size > 0) {
    return (
      <div className='shrink-0 border-b border-hairline'>
        <Alert tone='info' compact action={reloadButton}>
          {t('desktop.panel.reloadRequired')}
        </Alert>
      </div>
    );
  }
  return null;
}
