import { Alert, type FieldWidth, Skeleton } from '@repo/design-system';
import { type ReactNode, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';

function FormFieldError({ label, error }: { label: string; error: unknown }) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <Alert tone='destructive' title={label} compact>
      {t('config.error.formLoadFailure', message)}
    </Alert>
  );
}

/**
 * アプリのフォーム情報を非同期に取得するフォーム部品を、
 * ローディング表示とエラー表示で包みます
 */
export function AsyncFormField(props: {
  label: string;
  skeletonWidth?: Extract<FieldWidth, 'sm' | 'md' | 'lg' | 'full'>;
  children: ReactNode;
}) {
  const { label, skeletonWidth = 'lg', children } = props;

  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => <FormFieldError label={label} error={error} />}
    >
      <Suspense fallback={<Skeleton width={skeletonWidth} height='input' />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
