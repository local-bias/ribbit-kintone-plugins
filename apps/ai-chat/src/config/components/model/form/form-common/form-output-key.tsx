import { Skeleton } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { outputAppSingleLineTextPropertiesState } from '@/config/states/kintone';
import { outputKeyFieldCodeAtom } from '@/config/states/plugin';
import { AutocompleteFieldInput } from './autocomplete-field-input';

function FormOutputKeyComponent() {
  const fields = useAtomValue(outputAppSingleLineTextPropertiesState);
  const [fieldCode, setFieldCode] = useAtom(outputKeyFieldCodeAtom);

  return (
    <AutocompleteFieldInput
      label='キー情報を格納するフィールド'
      fields={fields}
      fieldCode={fieldCode}
      onChange={setFieldCode}
    />
  );
}

export default function FormOutputKey() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FormOutputKeyComponent />
    </Suspense>
  );
}
