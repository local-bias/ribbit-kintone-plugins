import { FieldCombobox, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { type AppFieldOption, appFieldsLoadableAtom } from '@/config/states/kintone';
import { conditionFieldCodeAtom } from '@/config/states/plugin';

const EMPTY_FIELDS: readonly AppFieldOption[] = [];

export default function FieldCodeForm() {
  const [fieldCode, setFieldCode] = useAtom(conditionFieldCodeAtom);
  const fieldsState = useAtomValue(appFieldsLoadableAtom);

  if (fieldsState.state === 'hasError') {
    const errorMessage =
      fieldsState.error instanceof Error ? fieldsState.error.message : String(fieldsState.error);
    return (
      <TextField
        label='対象フィールド'
        value={fieldCode}
        onChange={(event) => setFieldCode(event.target.value)}
        error={`フィールド情報が取得できませんでした: ${errorMessage}`}
        width='lg'
      />
    );
  }

  return (
    <FieldCombobox
      label='対象フィールド'
      fields={fieldsState.state === 'hasData' ? fieldsState.data : EMPTY_FIELDS}
      value={fieldCode}
      onChange={(nextValue) => setFieldCode(nextValue)}
      loading={fieldsState.state === 'loading'}
      width='lg'
      clearable
    />
  );
}
