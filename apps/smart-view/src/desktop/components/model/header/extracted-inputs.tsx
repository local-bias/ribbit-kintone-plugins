import { Autocomplete, Skeleton, TextField, Tooltip } from '@mui/material';
import { useAtomValue, useSetAtom } from '@repo/jotai';
import { Suspense } from 'react';
import { smartViewEdition } from '#edition';
import {
  extractedInputAppFieldPropertiesAtom,
  extractedSearchConditionsAtom,
  handleExtractedSearchAutocompleteChangeAtom,
  handleExtractedSearchInputChangeAtom,
  handleExtractedSearchMultiSelectChangeAtom,
  pluginConditionAtom,
} from '@/desktop/states/plugin';
import { autocompleteValuesAtom } from '@/desktop/states/records';
import type { PluginExtractedInput } from '@/schema/plugin-config';

type Props = { input: PluginExtractedInput; index: number };

function ExtractedAutocomplete({ input, index }: Props) {
  const appFields = useAtomValue(extractedInputAppFieldPropertiesAtom(input.joinConditionId));
  const searchCondition = useAtomValue(extractedSearchConditionsAtom(index))!;
  const suggests = useAtomValue(
    autocompleteValuesAtom({
      fieldCode: input.fieldCode,
      joinConditionId: input.joinConditionId,
    })
  );
  const onChange = useSetAtom(handleExtractedSearchAutocompleteChangeAtom(index));

  const field = Object.values(appFields).find((field) => field.code === input.fieldCode);

  if (Object.keys(appFields).length && !field) {
    return (
      <Tooltip title='フィールドが存在しないか、フィールドの設定が不正です'>
        <TextField
          sx={{ width: '250px' }}
          disabled
          label={input.fieldCode}
          variant='outlined'
          color='primary'
        />
      </Tooltip>
    );
  }

  const label = field?.label ?? input.fieldCode;
  const value = typeof searchCondition.value === 'string' ? searchCondition.value : null;

  return (
    <Autocomplete
      value={value || null}
      sx={{ width: '250px' }}
      options={suggests}
      onChange={onChange}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          InputLabelProps={{
            ...params.InputLabelProps,
            shrink: true,
          }}
          variant='outlined'
          color='primary'
        />
      )}
    />
  );
}

function ExtractedMultiSelect({ input, index }: Props) {
  const appFields = useAtomValue(extractedInputAppFieldPropertiesAtom(input.joinConditionId));
  const searchCondition = useAtomValue(extractedSearchConditionsAtom(index))!;
  const suggests = useAtomValue(
    autocompleteValuesAtom({
      fieldCode: input.fieldCode,
      joinConditionId: input.joinConditionId,
    })
  );
  const onChange = useSetAtom(handleExtractedSearchMultiSelectChangeAtom(index));

  const field = Object.values(appFields).find((field) => field.code === input.fieldCode);

  if (Object.keys(appFields).length && !field) {
    return (
      <Tooltip title='フィールドが存在しないか、フィールドの設定が不正です'>
        <TextField
          sx={{ width: '250px' }}
          disabled
          label={input.fieldCode}
          variant='outlined'
          color='primary'
        />
      </Tooltip>
    );
  }

  const label = field?.label ?? input.fieldCode;
  const value = Array.isArray(searchCondition.value) ? searchCondition.value : [];

  return (
    <Autocomplete
      multiple
      value={value}
      sx={{ width: '350px' }}
      options={suggests}
      onChange={onChange}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          InputLabelProps={{
            ...params.InputLabelProps,
            shrink: true,
          }}
          variant='outlined'
          color='primary'
        />
      )}
    />
  );
}

function ExtractedInput({ input, index }: Props) {
  const appFields = useAtomValue(extractedInputAppFieldPropertiesAtom(input.joinConditionId));
  const searchCondition = useAtomValue(extractedSearchConditionsAtom(index))!;
  const onChange = useSetAtom(handleExtractedSearchInputChangeAtom(index));

  const label =
    Object.values(appFields).find((field) => field.code === input.fieldCode)?.label ??
    input.fieldCode;

  const inputType = input.type === 'year' ? 'number' : input.type;

  return (
    <TextField
      variant='outlined'
      color='primary'
      type={inputType}
      label={label}
      value={searchCondition.value}
      onChange={onChange}
      InputLabelProps={{
        shrink: true,
      }}
      InputProps={{
        endAdornment: input.type === 'year' ? '年' : undefined,
      }}
    />
  );
}

function ExtractedInputContainer(props: Props) {
  if (!props.input.fieldCode || (!smartViewEdition.features.join && props.input.joinConditionId)) {
    return null;
  }

  switch (props.input.type) {
    case 'autocomplete':
      return <ExtractedAutocomplete {...props} />;
    case 'multi-select':
      return (
        <Suspense fallback={<Skeleton variant='rounded' width={250} height={52} />}>
          <ExtractedMultiSelect {...props} />
        </Suspense>
      );
    default:
      return (
        <Suspense fallback={<Skeleton variant='rounded' width={250} height={52} />}>
          <ExtractedInput {...props} />
        </Suspense>
      );
  }
}

export default function ExtractedInputs() {
  const { extractedInputs } = useAtomValue(pluginConditionAtom)!;
  const maxInputs = smartViewEdition.limits.maxExtractedInputs;
  const visibleInputs = maxInputs !== null ? extractedInputs.slice(0, maxInputs) : extractedInputs;

  return (
    <>
      {visibleInputs.map((input, i) => (
        <ExtractedInputContainer key={i} index={i} input={input} />
      ))}
    </>
  );
}
