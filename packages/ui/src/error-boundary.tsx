import styled from '@emotion/styled';
import { Alert, AlertTitle, Button } from '@mui/material';
import { URL_INQUIRY } from '@repo/constants';
import { type PropsWithChildren, useState } from 'react';
import { type FallbackProps, ErrorBoundary as PrimitiveErrorBoundary } from 'react-error-boundary';
import { LoaderWithLabel } from './loader';

export type ErrorBoundaryPluginConfig = {
  id: string;
  pluginReleasePageUrl?: string;
  manifest: {
    base: {
      name: { ja?: string; en: string };
      version: number | string;
    };
  };
};

export type ErrorBoundaryLabels = {
  retrying: string;
  occurred: string;
  unknownError: string;
  hints: string;
  retryTitle: string;
  retryDescription: string;
  retryButton: string;
  latestVersionTitle: string;
  latestVersionDescription1: string;
  latestVersionDescription2: string;
  latestVersionButton: string;
  updateSettingsTitle: string;
  updateSettingsDescription: string;
  updateSettingsSteps: string[];
  inquiryTitle: string;
  inquiryDescription: string;
  inquiryButton: string;
  pluginId: string;
  pluginName: string;
  version: string;
  errorMessage: string;
  errorStack: string;
  errorDetails: string;
};

const DEFAULT_LABELS: ErrorBoundaryLabels = {
  retrying: '再試行中',
  occurred: 'エラーが発生しました',
  unknownError: '不明なエラー',
  hints: 'エラー解決のヒント',
  retryTitle: '処理をリトライ',
  retryDescription: '以下の「リトライ」ボタンをクリックして、処理を再実行してください。',
  retryButton: 'リトライ',
  latestVersionTitle: '最新版のプラグインをインストール',
  latestVersionDescription1:
    'プラグインの最新版をインストールすることで、問題が解決する可能性があります。',
  latestVersionDescription2:
    '以下のリンクから最新版のプラグインをダウンロードし、再度インストールしてください。',
  latestVersionButton: '最新版をダウンロード',
  updateSettingsTitle: 'プラグイン設定を更新',
  updateSettingsDescription:
    '保存されているプラグイン設定情報が古くなっている可能性があります。以下の手順でプラグイン設定を更新してください。',
  updateSettingsSteps: [
    'プラグイン設定画面を開く',
    '設定を変更せず、「保存」 ボタンをクリック',
    'アプリを更新',
    '動作が改善されているか確認',
    '-- 動作が改善されない場合は加えて以下の手順 --',
    '再度プラグイン設定画面を開き、設定画面右下のリセットボタンをクリック',
    '必要な設定を行い、「保存」 ボタンをクリック',
    'アプリを更新',
    '動作が改善されているか確認',
  ],
  inquiryTitle: 'お問い合わせ',
  inquiryDescription:
    '上記全てを試しても解決しない場合、下記のエラー内容を添えて開発者までお問い合わせください。',
  inquiryButton: 'お問い合わせ',
  pluginId: 'プラグインID',
  pluginName: 'プラグイン名',
  version: 'バージョン',
  errorMessage: 'エラーメッセージ',
  errorStack: 'エラースタック',
  errorDetails: 'エラー詳細',
};

const extractDefaultErrorMessage = (error: unknown): string | undefined => {
  if (error instanceof Error) {
    return error.message;
  }
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.length > 0) {
      return message;
    }
  }
  if (typeof error === 'string') {
    return error;
  }
  return undefined;
};

type FallbackComponentProps = FallbackProps & {
  className?: string;
  config: ErrorBoundaryPluginConfig;
  labels?: Partial<ErrorBoundaryLabels>;
  getErrorMessage?: (error: unknown) => string | undefined;
  inquiryUrl?: string;
};

function ErrorFallbackComponent(props: FallbackComponentProps) {
  const { error, resetErrorBoundary, className, config, labels, getErrorMessage, inquiryUrl } =
    props;
  const [loading, setLoading] = useState(false);
  const resolvedLabels: ErrorBoundaryLabels = { ...DEFAULT_LABELS, ...labels };
  const resolvedMessage = getErrorMessage?.(error) ?? extractDefaultErrorMessage(error);
  const errorMessage = resolvedMessage || resolvedLabels.unknownError;
  const errorStack = error instanceof Error ? error.stack : undefined;

  const onRetry = () => {
    setLoading(true);
    setTimeout(() => {
      resetErrorBoundary();
      setLoading(false);
    }, 2000);
  };

  if (loading) {
    return <LoaderWithLabel label={resolvedLabels.retrying} />;
  }

  return (
    <div className={className}>
      <Alert severity='error'>
        <AlertTitle title={errorMessage}>{resolvedLabels.occurred}</AlertTitle>
        <h2>{resolvedLabels.hints}</h2>
        <ol>
          <li>
            <h3>{resolvedLabels.retryTitle}</h3>
            <p>{resolvedLabels.retryDescription}</p>
            <Button variant='contained' color='error' onClick={onRetry}>
              {resolvedLabels.retryButton}
            </Button>
          </li>
          {!!config.pluginReleasePageUrl && (
            <li>
              <h3>{resolvedLabels.latestVersionTitle}</h3>
              <p>
                {resolvedLabels.latestVersionDescription1}
                <br />
                {resolvedLabels.latestVersionDescription2}
              </p>
              <Button
                variant='contained'
                color='error'
                onClick={() => window.open(config.pluginReleasePageUrl, '_blank')}
              >
                {resolvedLabels.latestVersionButton}
              </Button>
            </li>
          )}
          <li>
            <h3>{resolvedLabels.updateSettingsTitle}</h3>
            <p>{resolvedLabels.updateSettingsDescription}</p>
            <ul>
              {resolvedLabels.updateSettingsSteps.map((step, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: 同一文言のステップが複数含まれる静的リストのため
                <li key={`${index}-${step}`}>{step}</li>
              ))}
            </ul>
          </li>
          <li>
            <h3>{resolvedLabels.inquiryTitle}</h3>
            <p>{resolvedLabels.inquiryDescription}</p>
            <pre>
              <code>
                {JSON.stringify(
                  {
                    [resolvedLabels.pluginId]: config.id,
                    [resolvedLabels.pluginName]:
                      config.manifest.base.name.ja ?? config.manifest.base.name.en,
                    [resolvedLabels.version]: config.manifest.base.version,
                    [resolvedLabels.errorMessage]: errorMessage,
                    [resolvedLabels.errorStack]: errorStack,
                    [resolvedLabels.errorDetails]: error,
                  },
                  null,
                  2
                )}
              </code>
            </pre>
            <Button
              variant='contained'
              color='error'
              onClick={() => window.open(inquiryUrl ?? URL_INQUIRY, '_blank')}
            >
              {resolvedLabels.inquiryButton}
            </Button>
          </li>
        </ol>
      </Alert>
    </div>
  );
}

const StyledErrorFallback = styled(ErrorFallbackComponent)`
  margin: 8px;

  h2 {
    font-size: 20px;
    margin-bottom: 8px;
    font-weight: bold;
  }
  h3 {
    font-size: 18px;
    margin: 0 0 6px;
    font-weight: bold;
  }
  p {
    margin: 0 0 8px;
  }

  ol {
    list-style: decimal;
    display: grid;
    gap: 32px;
    padding-inline-start: 16px;
  }

  ul {
    padding: 8px 0;
    list-style: disc;
    display: grid;
    gap: 8px;
    padding-inline-start: 16px;
  }

  pre {
    display: grid;
    background-color: rgb(31 41 55);
    color: rgb(243 244 246);
    padding: 16px;
    margin-bottom: 8px;
    max-width: 400px;
  }

  code {
    width: 100%;
    overflow-x: auto;
  }
`;

export type ErrorBoundaryProps = PropsWithChildren<{
  config: ErrorBoundaryPluginConfig;
  labels?: Partial<ErrorBoundaryLabels>;
  getErrorMessage?: (error: unknown) => string | undefined;
  inquiryUrl?: string;
}>;

export function ErrorBoundary(props: ErrorBoundaryProps) {
  const { children, config, labels, getErrorMessage, inquiryUrl } = props;
  return (
    <PrimitiveErrorBoundary
      fallbackRender={(fallbackProps) => (
        <StyledErrorFallback
          {...fallbackProps}
          config={config}
          labels={labels}
          getErrorMessage={getErrorMessage}
          inquiryUrl={inquiryUrl}
        />
      )}
    >
      {children}
    </PrimitiveErrorBoundary>
  );
}
