import { MenuItem, TextField, Tooltip } from '@mui/material';
import { useAtom } from '@repo/jotai';
import type { ChangeEventHandler, FC } from 'react';
import { smartViewEdition } from '#edition';
import { t } from '@/lib/i18n';
import { paginationChunkAtom } from '../../../states/plugin';

const PaginationChunkForm: FC = () => {
  const [paginationChunk, setPaginationChunk] = useAtom(paginationChunkAtom);

  const onChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    setPaginationChunk(Number(e.target.value));
  };

  if (!smartViewEdition.features.paginationChunkEditable) {
    return (
      <div style={{ marginTop: '12px' }}>
        <Tooltip title={t('common.config.plusOnly')}>
          <TextField
            label={t('config.app.form.paginationChunk.label')}
            select
            variant='outlined'
            color='primary'
            value={smartViewEdition.defaultPaginationChunk}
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
      </div>
    );
  }

  return (
    <div style={{ marginTop: '12px' }}>
      <TextField
        label={t('config.app.form.paginationChunk.label')}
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
    </div>
  );
};

export default PaginationChunkForm;
