import { FieldCombobox, Skeleton, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { t } from '@/lib/i18n';
import { srcAppFieldsState } from '../../../states/kintone';
import { srcFieldCodeAtom } from '../../../states/plugin';

function SrcFieldFormComponent() {
  const fields = useAtomValue(srcAppFieldsState);
  const [fieldCode, onChange] = useAtom(srcFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      label={t('config.condition.srcFieldCode.title')}
      width='lg'
      onChange={(code) => onChange(code)}
    />
  );
}

function SrcFieldForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <TextField
          label='対象フィールド'
          value=''
          readOnly
          width='lg'
          error={`フィールド情報の取得に失敗しました: ${error instanceof Error ? error.message : String(error)}`}
        />
      )}
    >
      <Suspense fallback={<Skeleton width='lg' height='input' />}>
        <SrcFieldFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SrcFieldForm;
