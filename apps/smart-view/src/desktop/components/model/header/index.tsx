import { useAtomValue } from '@repo/jotai';
import { smartViewDesktopEdition } from '#edition-desktop';
import { pluginConditionAtom } from '@/desktop/states/plugin';
import ExtractedInputs from './extracted-inputs';
import FieldSettingsButton from './field-settings-button';
import Layout from './layout';
import Pagination from './pagination';
import SearchInput from './search-input';
import StaleCacheAlert from './stale-cache-alert';
import TableDensityToggle from './table-density-toggle';
import ViewTypeSelect from './view-type-select';

const { BulkUpdateButton, CsvDownloadButton, PaginationChunkControl } = smartViewDesktopEdition;

export default function Header() {
  const condition = useAtomValue(pluginConditionAtom)!;

  return (
    <Layout condition={condition}>
      <div className='rad:flex rad:flex-wrap rad:gap-4 rad:items-center'>
        <SearchInput />
        <ExtractedInputs />
      </div>
      <div className='rad:flex rad:items-center rad:gap-2'>
        <StaleCacheAlert />
        <BulkUpdateButton />
        <FieldSettingsButton />
        <CsvDownloadButton />
        <TableDensityToggle />
        <ViewTypeSelect />
        <Pagination />
        <PaginationChunkControl />
      </div>
    </Layout>
  );
}
