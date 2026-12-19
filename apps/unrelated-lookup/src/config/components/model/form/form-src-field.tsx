import { Alert, FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { LANGUAGE } from '@/lib/global';
import { srcAppPropertiesState } from '../../../states/kintone';
import { handleSrcFieldChangeAtom, srcFieldAtom } from '../../../states/plugin';

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

function SrcFieldFormComponent() {
  const fields = useAtomValue(srcAppPropertiesState);
  const fieldCode = useAtomValue(srcFieldAtom);
  const onFieldChange = useSetAtom(handleSrcFieldChangeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => onFieldChange(code)}
      label='対象フィールド'
      lang={fieldLang}
      width='lg'
    />
  );
}

function SrcFieldForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <Alert tone='destructive'>
          フィールド情報の取得に失敗しました:{' '}
          {error instanceof Error ? error.message : String(error)}
        </Alert>
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SrcFieldFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SrcFieldForm;
