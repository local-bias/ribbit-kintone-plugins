import { Skeleton } from '@mui/material';
import { JotaiFieldSelect } from '@repo/jotai';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { dstAppSubtablePropertiesState } from '../../../states/kintone';
import { dstSubtableFieldCodeAtom } from '../../../states/plugin';

const handleFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(dstSubtableFieldCodeAtom, value);
});

function DstSubtableFormComponent() {
  const fieldCode = useAtomValue(dstSubtableFieldCodeAtom);
  const onFieldChange = useSetAtom(handleFieldCodeChangeAtom);

  return (
    <JotaiFieldSelect
      fieldPropertiesAtom={dstAppSubtablePropertiesState}
      fieldCode={fieldCode}
      onChange={onFieldChange}
    />
  );
}

export default function DstSubtableForm() {
  return (
    <Suspense fallback={<Skeleton variant='rounded' width={350} height={56} />}>
      <DstSubtableFormComponent />
    </Suspense>
  );
}
