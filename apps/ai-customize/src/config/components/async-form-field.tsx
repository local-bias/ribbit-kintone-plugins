import { type FieldWidth, Skeleton, TextField } from '@repo/design-system';
import { type ReactNode, Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';

function FormFieldError({
  label,
  error,
  width,
}: {
  label: string;
  error: unknown;
  width: FieldWidth;
}) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <TextField
      label={label}
      value=''
      readOnly
      error={t('config.error.formLoadFailure', message)}
      width={width}
      shrinkLabel
    />
  );
}

/**
 * アプリのフォーム情報を非同期に取得するフォーム部品を、ローディング表示とエラー表示で包みます
 */
export function AsyncFormField(props: { label: string; width?: FieldWidth; children: ReactNode }) {
  const { label, width = 'lg', children } = props;
  const skeletonWidth = width === 'xs' ? 'sm' : width;
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <FormFieldError label={label} error={error} width={width} />
      )}
    >
      <Suspense fallback={<Skeleton width={skeletonWidth} height='input' />}>{children}</Suspense>
    </ErrorBoundary>
  );
}
