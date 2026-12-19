import { SelectField, Tooltip } from '@repo/design-system';
import { useAtom } from 'jotai';
import type { FC } from 'react';
import { lookupEdition } from '#edition';
import { paginationChunkAtom } from '@/config/states/plugin';

const CHUNK_OPTIONS = [20, 40, 60, 80, 100].map((chunk) => ({
  value: String(chunk),
  label: String(chunk),
}));

const PaginationChunkForm: FC = () => {
  const [paginationChunk, setPaginationChunk] = useAtom(paginationChunkAtom);

  if (!lookupEdition.features.paginationChunkEditable) {
    return (
      <Tooltip content='この機能は拡張ルックアップ プラスでのみご利用いただけます'>
        <span className='inline-flex'>
          <SelectField
            label='1ページあたりの表示件数'
            value={String(lookupEdition.defaultPaginationChunk)}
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
      label='1ページあたりの表示件数'
      value={String(paginationChunk)}
      options={CHUNK_OPTIONS}
      width='sm'
      onChange={(event) => setPaginationChunk(Number(event.currentTarget.value))}
    />
  );
};

export default PaginationChunkForm;
