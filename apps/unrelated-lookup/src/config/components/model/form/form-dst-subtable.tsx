import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';
import { dstAppSubtablePropertiesState } from '../../../states/kintone';
import { dstSubtableFieldCodeAtom } from '../../../states/plugin';

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

function DstSubtableFormComponent() {
  const fields = useAtomValue(dstAppSubtablePropertiesState);
  const fieldCode = useAtomValue(dstSubtableFieldCodeAtom);
  const setFieldCode = useSetAtom(dstSubtableFieldCodeAtom);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => setFieldCode(code)}
      label='サブテーブル'
      lang={fieldLang}
      width='lg'
    />
  );
}

export default function DstSubtableForm() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <DstSubtableFormComponent />
    </Suspense>
  );
}
