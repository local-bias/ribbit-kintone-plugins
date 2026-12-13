import { ToastViewport } from '@repo/design-system';
import { store } from '@repo/jotai';
import { Provider } from 'jotai';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';
import { Launcher } from '../components/launcher';

/**
 * ランチャーのルート（Shadow Root 内）
 *
 * ランチャーの不具合でkintoneの画面を壊さないよう、失敗したら何も描画しない(アセットの実行は続く)
 */
export function LauncherApp() {
  return (
    <Provider store={store}>
      <ErrorBoundary fallback={null} onError={(error) => console.error('[ai-customize]', error)}>
        <Launcher />
        {/* 起動ボタン(右下)とドロワー(右側)に重ならないよう、左下に出す */}
        <ToastViewport placement='bottom-left' closeLabel={t('desktop.notice.dismiss')} />
      </ErrorBoundary>
    </Provider>
  );
}
