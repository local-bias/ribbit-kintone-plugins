import { URL_INQUIRY } from '@repo/constants';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { type PropsWithChildren, useState } from 'react';
import { type FallbackProps, ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';
import { Alert } from '../alert';
import { Button } from '../button';
import { Card, Inline, Stack } from '../layout';
import { Loader } from '../skeleton';

export interface ErrorBoundaryPluginMeta {
  id: string;
  pluginReleasePageUrl?: string;
  manifest: {
    base: {
      name: { ja?: string; en: string };
      version: number | string;
    };
  };
}

export interface PluginErrorBoundaryLabels {
  occurred: string;
  unknownError: string;
  retrying: string;
  retryButton: string;
  latestVersionButton: string;
  inquiryButton: string;
  detailsSummary: string;
  pluginName: string;
  version: string;
  pluginId: string;
}

const DEFAULT_ERROR_LABELS: PluginErrorBoundaryLabels = {
  occurred: 'エラーが発生しました',
  unknownError: '不明なエラーが発生しました',
  retrying: '再試行しています...',
  retryButton: '再試行する',
  latestVersionButton: '最新版を確認',
  inquiryButton: 'お問い合わせ',
  detailsSummary: 'エラー詳細を表示',
  pluginName: 'プラグイン名',
  version: 'バージョン',
  pluginId: 'プラグイン ID',
};

export interface PluginErrorBoundaryProps extends PropsWithChildren {
  config: ErrorBoundaryPluginMeta;
  inquiryUrl?: string;
  labels?: Partial<PluginErrorBoundaryLabels>;
  getErrorMessage?: (error: unknown) => string | undefined;
}

function extractMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  if (typeof error === 'string' && error.length > 0) {
    return error;
  }
  return fallback;
}

function ErrorFallback({
  error,
  resetErrorBoundary,
  config,
  inquiryUrl = URL_INQUIRY,
  labels: labelsProp,
  getErrorMessage,
}: FallbackProps & {
  config: ErrorBoundaryPluginMeta;
  inquiryUrl?: string;
  labels?: Partial<PluginErrorBoundaryLabels>;
  getErrorMessage?: (error: unknown) => string | undefined;
}) {
  const labels: PluginErrorBoundaryLabels = { ...DEFAULT_ERROR_LABELS, ...labelsProp };
  const [retrying, setRetrying] = useState(false);
  const message = getErrorMessage?.(error) ?? extractMessage(error, labels.unknownError);
  const stack = error instanceof Error ? error.stack : undefined;
  const pluginName = config.manifest.base.name.ja ?? config.manifest.base.name.en;

  const handleRetry = () => {
    setRetrying(true);
    setTimeout(() => {
      resetErrorBoundary();
      setRetrying(false);
    }, 300);
  };

  if (retrying) {
    return <Loader label={labels.retrying} />;
  }

  return (
    <div className='p-4'>
      <Card elevation={2} padding='md'>
        <Stack gap='md'>
          <Alert tone='destructive' title={labels.occurred}>
            <p className='m-0 break-all text-[13px]'>{message}</p>
          </Alert>

          <Inline gap='sm'>
            <Button
              variant='primary'
              size='sm'
              startIcon={<RefreshCw className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={handleRetry}
            >
              {labels.retryButton}
            </Button>
            {config.pluginReleasePageUrl && (
              <Button
                variant='outline'
                size='sm'
                endIcon={<ExternalLink className='h-3.5 w-3.5' strokeWidth={1.75} />}
                onClick={() =>
                  window.open(config.pluginReleasePageUrl, '_blank', 'noopener,noreferrer')
                }
              >
                {labels.latestVersionButton}
              </Button>
            )}
            <Button
              variant='ghost'
              size='sm'
              endIcon={<ExternalLink className='h-3.5 w-3.5' strokeWidth={1.75} />}
              onClick={() => window.open(inquiryUrl, '_blank', 'noopener,noreferrer')}
            >
              {labels.inquiryButton}
            </Button>
          </Inline>

          <details className='border-t border-hairline pt-3 text-[12px] text-fg-muted'>
            <summary className='cursor-pointer font-medium text-fg-body'>
              {labels.detailsSummary}
            </summary>
            <dl className='mt-2 grid grid-cols-[120px_1fr] gap-y-1 text-[12px]'>
              <dt className='text-fg-subtle'>{labels.pluginName}</dt>
              <dd className='m-0 font-mono text-fg'>{pluginName}</dd>
              <dt className='text-fg-subtle'>{labels.version}</dt>
              <dd className='m-0 font-mono text-fg'>{String(config.manifest.base.version)}</dd>
              <dt className='text-fg-subtle'>{labels.pluginId}</dt>
              <dd className='m-0 font-mono text-fg'>{config.id}</dd>
            </dl>
            {stack && (
              <pre className='mt-2 max-h-40 overflow-auto border border-hairline bg-bg-subtle p-3 font-mono text-[11px] leading-[1.5] text-fg-body'>
                {stack}
              </pre>
            )}
          </details>
        </Stack>
      </Card>
    </div>
  );
}

/**
 * MUI / Emotion に依存しない共通 ErrorBoundary。
 */
export function PluginErrorBoundary({
  children,
  config,
  inquiryUrl,
  labels,
  getErrorMessage,
}: PluginErrorBoundaryProps) {
  return (
    <ReactErrorBoundary
      fallbackRender={(props) => (
        <ErrorFallback
          {...props}
          config={config}
          inquiryUrl={inquiryUrl}
          labels={labels}
          getErrorMessage={getErrorMessage}
        />
      )}
    >
      {children}
    </ReactErrorBoundary>
  );
}
