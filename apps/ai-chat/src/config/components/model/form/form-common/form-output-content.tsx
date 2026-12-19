import { Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { outputAppTextPropertiesState } from '@/config/states/kintone';
import { outputContentFieldCodeAtom } from '@/config/states/plugin';
import { AutocompleteFieldInput } from './autocomplete-field-input';

function FormOutputContentComponent() {
  const fields = useAtomValue(outputAppTextPropertiesState);
  const [fieldCode, setFieldCode] = useAtom(outputContentFieldCodeAtom);

  return <AutocompleteFieldInput fields={fields} fieldCode={fieldCode} onChange={setFieldCode} />;
}

export default function FormOutputContent() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormOutputContentComponent />
    </Suspense>
  );
}
