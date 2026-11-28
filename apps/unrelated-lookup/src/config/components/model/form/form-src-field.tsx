import { JotaiFieldSelect } from '@konomi-app/kintone-utilities-jotai';
import { Skeleton, TextField } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { Suspense } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { srcAppPropertiesState } from '../../../states/kintone';
import { handleSrcFieldChangeAtom, srcFieldAtom } from '../../../states/plugin';

function SrcFieldFormComponent() {
  const fieldCode = useAtomValue(srcFieldAtom);
  const onFieldChange = useSetAtom(handleSrcFieldChangeAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={srcAppPropertiesState}
      fieldCode={fieldCode}
      onChange={onFieldChange}
    />
  );
}

function SrcFieldForm() {
  return (
    <ErrorBoundary
      FallbackComponent={({ error }) => (
        <TextField
          error
          label='対象フィールド'
          variant='outlined'
          color='primary'
          helperText={`フィールド情報の取得に失敗しました: ${error instanceof Error ? error.message : String(error)}`}
        />
      )}
    >
      <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
        <SrcFieldFormComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

export default SrcFieldForm;
