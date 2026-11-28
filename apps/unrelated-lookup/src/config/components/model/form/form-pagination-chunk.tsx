import { lookupEdition } from '#edition';
import { MenuItem, TextField, Tooltip } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { ChangeEventHandler, FC } from 'react';
import { paginationChunkAtom } from '@/config/states/plugin';

const PaginationChunkForm: FC = () => {
  const [paginationChunk, setPaginationChunk] = useAtom(paginationChunkAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setPaginationChunk(Number(e.target.value));
  };

  if (!lookupEdition.features.paginationChunkEditable) {
    return (
      <Tooltip title='この機能は拡張ルックアップ プラスでのみご利用いただけます'>
        <TextField
          label='1ページあたりの表示件数'
          select
          variant='outlined'
          color='primary'
          value={lookupEdition.defaultPaginationChunk}
          disabled
          sx={{ width: '170px' }}
        >
          {[20, 40, 60, 80, 100].map((chunk) => (
            <MenuItem key={chunk} value={chunk}>
              {chunk}
            </MenuItem>
          ))}
        </TextField>
      </Tooltip>
    );
  }

  return (
    <TextField
      label='1ページあたりの表示件数'
      select
      variant='outlined'
      color='primary'
      value={paginationChunk}
      onChange={onChange}
      sx={{ width: '170px' }}
    >
      {[20, 40, 60, 80, 100].map((chunk) => (
        <MenuItem key={chunk} value={chunk}>
          {chunk}
        </MenuItem>
      ))}
    </TextField>
  );
};

export default PaginationChunkForm;
