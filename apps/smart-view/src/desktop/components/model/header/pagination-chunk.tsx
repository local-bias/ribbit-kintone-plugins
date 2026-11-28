import { MenuItem, TextField } from '@mui/material';
import { atom, useAtomValue, useSetAtom } from '@repo/jotai';
import type { ChangeEvent } from 'react';
import { paginationChunkAtom, paginationIndexAtom } from '../../../states/pagination';
import { pluginConditionAtom } from '../../../states/plugin';
import { currentPaginationIndexAtom } from '../../../states/records';

export const handleChunkChangeAtom = atom(
  null,
  (get, set, event: ChangeEvent<HTMLInputElement>) => {
    const chunk = Number(event.target.value);
    // 表示件数を変えても、表示していたページの先頭の行が含まれるページを表示する
    const firstRowIndex = (get(currentPaginationIndexAtom) - 1) * get(paginationChunkAtom);
    set(paginationChunkAtom, chunk);
    set(paginationIndexAtom, Math.floor(firstRowIndex / chunk) + 1);
  }
);

function PaginationChunkComponent() {
  const paginationChunk = useAtomValue(paginationChunkAtom);
  const onChunkChange = useSetAtom(handleChunkChangeAtom);

  return (
    <div>
      <TextField
        label='表示件数'
        select
        variant='outlined'
        color='primary'
        size='small'
        value={paginationChunk}
        onChange={onChunkChange}
        sx={{ minWidth: '80px' }}
      >
        {[20, 40, 60, 80, 100].map((chunk) => (
          <MenuItem key={chunk} value={chunk}>
            {chunk}
          </MenuItem>
        ))}
      </TextField>
    </div>
  );
}

export default function PaginationChunk() {
  const condition = useAtomValue(pluginConditionAtom);

  if (!condition?.isPaginationChunkControlShown) {
    return null;
  }
  return <PaginationChunkComponent />;
}
