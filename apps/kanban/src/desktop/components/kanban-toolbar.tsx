import styled from '@emotion/styled';
import { isMobile } from '@konomi-app/kintone-utilities';
import {
  ToolbarAddButton,
  ToolbarContainer,
  ToolbarSearchClear,
  ToolbarSearchIcon,
  ToolbarSearchInput,
  ToolbarSearchWrapper,
  ToolbarSpacer,
} from '@repo/ui';
import { kanbanEdition } from '#edition';
import { type FC, useMemo, useState } from 'react';
import { t } from '@/lib/i18n';
import { KanbanFilterMenu } from './kanban-filter-menu';

interface KanbanToolbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onAddCard: () => void;
}

// モバイル版は kintone 側の固定ヘッダーがデスクトップと異なる高さで
// スクロール領域の外に存在するため、PC 用の top オフセット（48px）を適用すると
// ツールバーが先頭のカードと重なってしまう。モバイルでは 0 に補正する。
const ResponsiveToolbarContainer = styled(ToolbarContainer)<{ $isMobile: boolean }>`
  ${({ $isMobile }) => $isMobile && `top: 0;`}

  /* sticky はブラウザにより印刷時の挙動が不安定なため、印刷時は通常の配置に戻す */
  @media print {
    position: static;
  }
`;

export const KanbanToolbar: FC<KanbanToolbarProps> = ({
  searchQuery,
  onSearchChange,
  onAddCard,
}) => {
  const [filterOpen, setFilterOpen] = useState(false);
  const isMobileView = useMemo(() => isMobile(), []);

  return (
    <ResponsiveToolbarContainer $isMobile={isMobileView}>
      <ToolbarSearchWrapper>
        <ToolbarSearchIcon>🔍</ToolbarSearchIcon>
        {kanbanEdition.features.search ? (
          <>
            <ToolbarSearchInput
              type='text'
              placeholder={t('desktop.toolbar.search')}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
            />
            {searchQuery && (
              <ToolbarSearchClear onClick={() => onSearchChange('')}>×</ToolbarSearchClear>
            )}
          </>
        ) : (
          <ToolbarSearchInput type='text' disabled placeholder={t('desktop.toolbar.search')} />
        )}
      </ToolbarSearchWrapper>
      <KanbanFilterMenu
        open={filterOpen}
        onToggle={() => setFilterOpen((v) => !v)}
        onClose={() => setFilterOpen(false)}
      />
      <ToolbarSpacer />
      <ToolbarAddButton onClick={onAddCard}>+ {t('desktop.toolbar.addCard')}</ToolbarAddButton>
    </ResponsiveToolbarContainer>
  );
};
