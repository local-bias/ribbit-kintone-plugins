import { Combobox, type ComboboxOption, TextField } from '@repo/design-system';
import { useAtom, useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { appFieldsLoadableAtom } from '@/config/states/kintone';
import { conditionFieldCodeAtom } from '@/config/states/plugin';

export default function FieldCodeForm() {
  const [fieldCode, setFieldCode] = useAtom(conditionFieldCodeAtom);
  const fieldsState = useAtomValue(appFieldsLoadableAtom);

  const options = useMemo<ComboboxOption[]>(() => {
    if (fieldsState.state !== 'hasData') {
      return [];
    }
    return fieldsState.data.map((field) => ({
      value: field.code,
      label: field.label,
      meta: `コード: ${field.code}`,
      keywords: [field.code, field.label],
    }));
  }, [fieldsState]);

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
    <Combobox
      label='対象フィールド'
      placeholder='フィールドを選択してください'
      value={fieldCode}
      onChange={(nextValue) => setFieldCode(nextValue)}
      options={options}
      loading={fieldsState.state === 'loading'}
      width='lg'
      clearable
    />
  );
}
