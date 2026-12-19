import { Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { outputAppFilePropertiesState } from '@/config/states/kintone';
import { outputFileFieldCodeAtom } from '@/config/states/plugin';
import { AutocompleteFieldInput } from './autocomplete-field-input';

function FormOutputFileFieldComponent() {
  const fields = useAtomValue(outputAppFilePropertiesState);
  const [fieldCode, setFieldCode] = useAtom(outputFileFieldCodeAtom);

  return (
    <AutocompleteFieldInput fields={fields} fieldCode={fieldCode ?? ''} onChange={setFieldCode} />
  );
}

export default function FormOutputFileField() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormOutputFileFieldComponent />
    </Suspense>
  );
}
