import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { Autocomplete, IconButton, Skeleton, TextField, Tooltip } from '@mui/material';
import { useAtomValue, useSetAtom } from 'jotai';
import { type FC, memo, Suspense } from 'react';
import { subtableFieldsAtom } from '../../../states/kintone';
import {
  handleAddFieldAtom,
  handleFieldChangeAtom,
  handleRemoveFieldAtom,
  ignoreFieldsAtom,
} from '../../../states/plugin';

const Component: FC = () => {
  const selectedFields = useAtomValue(ignoreFieldsAtom);
  const fields = useAtomValue(subtableFieldsAtom);
  const onFieldChange = useSetAtom(handleFieldChangeAtom);
  const addField = useSetAtom(handleAddFieldAtom);
  const removeField = useSetAtom(handleRemoveFieldAtom);

  return (
    <div className='flex flex-col gap-4'>
      {selectedFields.map((value, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: 文字列配列のため同一値（空文字含む）の行が存在し得る
        <div key={i} className='flex items-center gap-2'>
          <Autocomplete
            value={fields.find((field) => field.code === value) ?? null}
            sx={{ width: '350px' }}
            options={fields}
            isOptionEqualToValue={(option, v) => option.code === v.code}
            getOptionLabel={(option) => `${option.label}(${option.code})`}
            onChange={(_, field) => onFieldChange({ rowIndex: i, value: field?.code ?? '' })}
            renderInput={(params) => (
              <TextField {...params} label='対象フィールド' variant='outlined' color='primary' />
            )}
          />
          <Tooltip title='フィールドを追加する'>
            <IconButton size='small' onClick={() => addField(i)}>
              <AddIcon fontSize='small' />
            </IconButton>
          </Tooltip>
          {selectedFields.length > 1 && (
            <Tooltip title='このフィールドを削除する'>
              <IconButton size='small' onClick={() => removeField(i)}>
                <DeleteIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ))}
    </div>
  );
};

const Placeholder: FC = () => (
  <div className='flex flex-col gap-4'>
    {['placeholder-1', 'placeholder-2', 'placeholder-3'].map((key) => (
      <div key={key} className='flex items-center gap-2'>
        <Skeleton variant='rounded' width={360} height={56} />
        <Skeleton variant='circular' width={24} height={24} />
        <Skeleton variant='circular' width={24} height={24} />
      </div>
    ))}
  </div>
);

const Container: FC = () => {
  return (
    <Suspense fallback={<Placeholder />}>
      <Component />
    </Suspense>
  );
};

export default memo(Container);
