import { FieldCombobox, type FieldWidth, Skeleton } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { type FC, Suspense } from 'react';
import { LANGUAGE } from '@/lib/global';
import { srcAppPropertiesState } from '../../../states/kintone';

type Props = {
  fieldCode: string;
  onChange: (code: string) => void;
  label?: string;
  disabled?: boolean;
  width?: FieldWidth;
};

const fieldLang: 'ja' | 'en' = LANGUAGE === 'en' ? 'en' : 'ja';

const Inner: FC<Props> = ({
  fieldCode,
  onChange,
  label = '対象フィールド',
  disabled,
  width = 'lg',
}) => {
  const fields = useAtomValue(srcAppPropertiesState);

  return (
    <FieldCombobox
      fields={fields}
      value={fieldCode}
      onChange={(code) => onChange(code)}
      label={label}
      lang={fieldLang}
      disabled={disabled}
      width={width}
    />
  );
};

const SelectSrcFields: FC<Props> = (props) => (
  <Suspense fallback={<Skeleton width={props.width === 'md' ? 'md' : 'lg'} height='input' />}>
    <Inner {...props} />
  </Suspense>
);

export default SelectSrcFields;
