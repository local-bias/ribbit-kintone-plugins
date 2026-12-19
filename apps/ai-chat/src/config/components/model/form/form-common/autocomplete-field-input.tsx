import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { FieldCombobox } from '@repo/design-system';

type Props = {
  fields: kintoneAPI.FieldProperty[];
  fieldCode: string;
  onChange: (code: string) => void;
  label?: string;
};

export function AutocompleteFieldInput({
  fields,
  fieldCode,
  onChange,
  label = '対象フィールド',
}: Props) {
  return (
    <FieldCombobox
      label={label}
      fields={fields}
      value={fieldCode}
      width='lg'
      onChange={(nextCode) => onChange(nextCode)}
    />
  );
}
