import { SelectField, Tooltip } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { smartViewEdition } from '#edition';
import { t } from '@/lib/i18n';
import { paginationChunkAtom } from '../../../states/plugin';

const CHUNK_OPTIONS = [20, 40, 60, 80, 100].map((chunk) => ({
  value: String(chunk),
  label: String(chunk),
}));

const PaginationChunkForm: FC = () => {
  const [paginationChunk, setPaginationChunk] = useAtom(paginationChunkAtom);

  if (!smartViewEdition.features.paginationChunkEditable) {
    return (
      <Tooltip content={t('common.config.plusOnly')}>
        <span>
          <SelectField
            label={t('config.app.form.paginationChunk.label')}
            value={String(smartViewEdition.defaultPaginationChunk)}
            options={CHUNK_OPTIONS}
            width='sm'
            disabled
          />
        </span>
      </Tooltip>
    );
  }

  return (
    <SelectField
      label={t('config.app.form.paginationChunk.label')}
      value={String(paginationChunk)}
      options={CHUNK_OPTIONS}
      width='sm'
      onChange={(e) => setPaginationChunk(Number(e.target.value))}
    />
  );
};

export default PaginationChunkForm;
