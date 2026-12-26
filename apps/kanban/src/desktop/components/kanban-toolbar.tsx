import { isMobile } from '@konomi-app/kintone-utilities';
import { Button, SearchField } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue } from 'jotai';
import { Plus } from 'lucide-react';
import { type FC, useMemo } from 'react';
import { kanbanEdition } from '#edition';
import { t } from '@/lib/i18n';
import { isMaximizedAtom } from '../public-state';
import { KanbanFilterMenu } from './kanban-filter-menu';
import { MaximizeButton } from './maximize-button';

interface KanbanToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onAddCard: () => void;
}

export const KanbanToolbar: FC<KanbanToolbarProps> = ({
  searchQuery,
  onSearchChange,
  onAddCard,
}) => {
  const isMobileView = useMemo(() => isMobile(), []);
  const isMaximized = useAtomValue(isMaximizedAtom);

  return (
    <div
      className={clsx(
        // モバイル版は kintone 側の固定ヘッダーがスクロール領域外、全画面表示では画面上端から始まるため top-0 に補正する
        'sticky z-10 flex flex-wrap items-center gap-2.5 border-b border-hairline bg-surface px-4 py-2.5 print:static',
        isMobileView || isMaximized ? 'top-0' : 'top-(--rb-kintone-header-h)'
      )}
    >
      <SearchField
        size='sm'
        width='md'
        value={kanbanEdition.features.search ? searchQuery : ''}
        onValueChange={onSearchChange}
        disabled={!kanbanEdition.features.search}
        placeholder={t('desktop.toolbar.search')}
        clearLabel={t('desktop.toolbar.searchClear')}
      />
      <KanbanFilterMenu />
      <div className='flex-1' />
      <MaximizeButton />
      <Button
        variant='primary'
        size='sm'
        startIcon={<Plus className='size-4' strokeWidth={1.75} />}
        onClick={onAddCard}
      >
        {t('desktop.toolbar.addCard')}
      </Button>
    </div>
  );
};
