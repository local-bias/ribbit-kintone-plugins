import { FieldCombobox, Skeleton } from '@repo/design-system';
import { atom, useAtomValue, useSetAtom } from 'jotai';
import { Suspense } from 'react';
import { stringFieldsAtom } from '@/config/states/kintone';
import { targetFieldState } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';

const handleFieldCodeChangeAtom = atom(null, (_, set, value: string) => {
  set(targetFieldState, value);
});

function TargetFieldSelectContent() {
  const fields = useAtomValue(stringFieldsAtom);
  const fieldCode = useAtomValue(targetFieldState);
  const onChange = useSetAtom(handleFieldCodeChangeAtom);

  return (
    <FieldCombobox
      fields={fields}
      label={t('config.targetField.title')}
      value={fieldCode}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='md'
      onChange={onChange}
    />
  );
}

export default function TargetFieldSelect() {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <TargetFieldSelectContent />
    </Suspense>
  );
}
