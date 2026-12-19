import { Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { logAppFilePropertiesState } from '@/config/states/kintone';
import { logAppFileFieldCodeAtom } from '@/config/states/plugin';
import { AutocompleteFieldInput } from './autocomplete-field-input';

function FormLogFileFieldComponent() {
  const fields = useAtomValue(logAppFilePropertiesState);
  const [fieldCode, setFieldCode] = useAtom(logAppFileFieldCodeAtom);

  return (
    <AutocompleteFieldInput fields={fields} fieldCode={fieldCode ?? ''} onChange={setFieldCode} />
  );
}

export default function FormLogFileField() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormLogFileFieldComponent />
    </Suspense>
  );
}
