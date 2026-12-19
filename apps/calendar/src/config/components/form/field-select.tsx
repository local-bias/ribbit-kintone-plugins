import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FieldCombobox, type FieldWidth, Skeleton } from '@repo/design-system';
import { type Atom, useAtomValue } from 'jotai';
import { Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';
import { t } from '@/lib/i18n-plugin';

interface ConfigFieldSelectProps {
  fieldPropertiesAtom: Atom<kintoneAPI.FieldProperty[] | Promise<kintoneAPI.FieldProperty[]>>;
  fieldCode: string;
  onChange: (code: string) => void;
  label?: string;
  placeholder?: string;
  width?: FieldWidth;
}

function ConfigFieldSelectInner({
  fieldPropertiesAtom,
  fieldCode,
  onChange,
  label,
  placeholder,
  width = 'lg',
}: ConfigFieldSelectProps) {
  const fields = useAtomValue(fieldPropertiesAtom);

  return (
    <FieldCombobox
      label={label ?? t('common.field.targetField')}
      placeholder={placeholder ?? t('common.field.selectPlaceholder')}
      fields={fields}
      value={fieldCode}
      lang={LANGUAGE === 'en' ? 'en' : 'ja'}
      width={width}
      onChange={(nextCode) => onChange(nextCode)}
    />
  );
}

export function ConfigFieldSelect(props: ConfigFieldSelectProps) {
  return (
    <Suspense fallback={<Skeleton width='lg' height='input' />}>
      <ConfigFieldSelectInner {...props} />
    </Suspense>
  );
}
