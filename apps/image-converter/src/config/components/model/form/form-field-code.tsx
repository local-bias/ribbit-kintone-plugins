import { FieldCombobox, Skeleton } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { currentAppFileFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';

const fieldCodeAtom = getConditionPropertyAtom('targetFileFieldCode');

const handleFieldCodeChange = atom(null, (_, set, newValue: string) => {
  set(fieldCodeAtom, newValue);
});

function FileFieldCodeFormContent() {
  const fields = useAtomValue(currentAppFileFieldsAtom);
  const fieldCode = useAtomValue(fieldCodeAtom);
  const onChange = useSetAtom(handleFieldCodeChange);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => onChange(code)}
      label='ファイルを保存する添付ファイルフィールド'
      width='lg'
    />
  );
}

export default function FileFieldCodeForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <FileFieldCodeFormContent />
    </Suspense>
  );
}
