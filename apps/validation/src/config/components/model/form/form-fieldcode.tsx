import { FieldCombobox, Skeleton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { useAtomCallback } from 'jotai/utils';
import { Suspense, useCallback } from 'react';
import { currentAppFieldsAtom } from '@/config/states/kintone';
import { getConditionPropertyAtom } from '@/config/states/plugin';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n';

const fieldCodeAtom = getConditionPropertyAtom('fieldCode');

function FieldCodeFormContent() {
  const fields = useAtomValue(currentAppFieldsAtom);
  const value = useAtomValue(fieldCodeAtom);

  const onChange = useAtomCallback(
    useCallback((_, set, nextValue: string) => {
      set(fieldCodeAtom, nextValue);
    }, [])
  );

  return (
    <FieldCombobox
      fields={fields}
      label={t('config.condition.fieldCode.title')}
      value={value}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width='md'
      onChange={onChange}
    />
  );
}

function FieldCodeFormPlaceholder() {
  return <Skeleton width='lg' height='input' />;
}

export default function FieldCodeForm() {
  return (
    <Suspense fallback={<FieldCodeFormPlaceholder />}>
      <FieldCodeFormContent />
    </Suspense>
  );
}
