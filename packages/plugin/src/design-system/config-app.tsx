import { URL_BANNER, URL_PROMOTION } from '@repo/constants';
import {
  ConfigBanner,
  ConfigShell,
  type ErrorBoundaryPluginMeta,
  Loader,
  PluginErrorBoundary,
} from '@repo/design-system';
import { store } from '@repo/jotai/store';
import type { PluginVersionMeta } from '@repo/utils';
import { Provider } from 'jotai';
import { type ReactNode, Suspense } from 'react';
import { DesignSystemVersionNotice } from './version-notice';

export interface DesignSystemConfigAppProps {
  /** プラグイン設定メタ情報（`plugin.config.mjs`） */
  config: ErrorBoundaryPluginMeta & PluginVersionMeta;
  /** ローディング文言用の翻訳関数（任意） */
  t?: (key: 'common.config.rootIsLoading' | 'common.config.formIsLoading') => string;
  /** サイドバー（単一設定画面では省略） */
  sidebar?: ReactNode;
  /** メイン設定フォーム */
  children: ReactNode;
  /** 固定フッター（フッター不要な案内専用画面では省略可） */
  footer?: ReactNode;
  /** 右ペインバナー URL（既定: `URL_BANNER`。`null` で非表示） */
  bannerUrl?: string | null;
  /** フッター下プロモーション iframe URL（既定: `URL_PROMOTION`。`null` で非表示） */
  promotionUrl?: string | null;
  /** 設定画面を開いたときに最新バージョン確認と更新案内を表示するか（既定: `true`） */
  checkForUpdates?: boolean;
}

/**
 * `@repo/design-system` 採用プラグイン設定画面の共通ルートシェル。
 * `Suspense` + Jotai `Provider` + `PluginErrorBoundary` + `ConfigShell` を一括構成します。
 */
export function DesignSystemConfigApp({
  config,
  t,
  sidebar,
  children,
  footer,
  bannerUrl = URL_BANNER,
  promotionUrl = URL_PROMOTION,
  checkForUpdates = true,
}: DesignSystemConfigAppProps) {
  const rootLoadingLabel = t?.('common.config.rootIsLoading') ?? '画面の描画を待機しています';
  const formLoadingLabel = t?.('common.config.formIsLoading') ?? '設定情報を取得しています';

  return (
    <Suspense fallback={<Loader label={rootLoadingLabel} />}>
      <Provider store={store}>
        <PluginErrorBoundary config={config}>
          <Suspense fallback={<Loader label={formLoadingLabel} />}>
            <ConfigShell
              sidebar={
                sidebar ? (
                  <PluginErrorBoundary config={config}>{sidebar}</PluginErrorBoundary>
                ) : undefined
              }
              notice={checkForUpdates ? <DesignSystemVersionNotice config={config} /> : undefined}
              banner={bannerUrl ? <ConfigBanner url={bannerUrl} /> : undefined}
              footer={footer}
              promotionUrl={promotionUrl ?? undefined}
            >
              <PluginErrorBoundary config={config}>{children}</PluginErrorBoundary>
            </ConfigShell>
          </Suspense>
        </PluginErrorBoundary>
      </Provider>
    </Suspense>
  );
}
