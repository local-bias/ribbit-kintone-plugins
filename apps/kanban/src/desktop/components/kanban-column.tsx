import { clsx } from 'clsx';
import { AlertTriangle } from 'lucide-react';
import { type FC, memo } from 'react';
import { getContrastTextColor, resolveSafeHexColor } from '@/lib/color';
import type { ColumnOption } from '@/lib/column-field';
import { t } from '@/lib/i18n';
import type { KanbanColumnGroup, KanbanSubColumn } from '../hooks/use-kanban-layout';
import type { KanbanActions } from './kanban-actions';
import { isWipExceeded, LaneBody, LaneCount, LaneDropZone, LaneToggle } from './lane-parts';

/** カラムの高さはボードに合わせ、幅は内容に左右されない固定値にする */
const LANE_CLASS_NAME =
  'flex h-full min-h-0 shrink-0 flex-col overflow-clip rounded-control border border-hairline shadow-elev-1 snap-start print:h-auto';
const COLLAPSED_WIDTH_CLASS_NAME = 'w-11';
const VERTICAL_LABEL_CLASS_NAME = '[writing-mode:vertical-rl]';

interface LaneProps {
  group: KanbanColumnGroup;
  isCollapsed: boolean;
  statusOptions: ColumnOption[];
  /** カードをドラッグして移動できるか（読み取り専用フィールドでは false） */
  isCardMovable: boolean;
  /** メニューからカラムを変更できるか */
  isStatusMovable: boolean;
  wipLimit: number;
  actions: KanbanActions;
}

// ─── フラットカラム (1階層) ─────────────

export const FlatColumn: FC<LaneProps> = memo(
  ({ group, isCollapsed, statusOptions, isCardMovable, isStatusMovable, wipLimit, actions }) => {
    const label = group.label || t('desktop.noStatus');
    const cards = group.subColumns[0]?.cards ?? [];
    const safeColor = resolveSafeHexColor(group.color);

    return (
      <LaneDropZone
        status={group.key}
        group=''
        label={label}
        actions={actions}
        className={clsx(
          LANE_CLASS_NAME,
          isCollapsed ? COLLAPSED_WIDTH_CLASS_NAME : 'w-75 max-w-[85%]'
        )}
      >
        <header
          className={clsx(
            'flex items-center gap-2 bg-surface',
            isCollapsed
              ? 'min-h-0 flex-1 flex-col py-1.5'
              : 'shrink-0 border-b border-hairline py-1.5 pr-1.5 pl-4'
          )}
        >
          <span
            aria-hidden='true'
            className={clsx('size-2.5 shrink-0 rounded-pill', !safeColor && 'bg-fg-subtle')}
            style={safeColor ? { backgroundColor: safeColor } : undefined}
          />
          <h3
            title={label}
            className={clsx(
              'm-0 truncate text-sm font-semibold text-fg',
              isCollapsed ? ['min-h-0', VERTICAL_LABEL_CLASS_NAME] : 'min-w-0 flex-1'
            )}
          >
            {label}
          </h3>
          <LaneCount count={cards.length} wipLimit={wipLimit} isCompact={isCollapsed} />
          <div className={clsx('shrink-0 print:hidden', isCollapsed && 'order-first')}>
            <LaneToggle
              label={label}
              isCollapsed={isCollapsed}
              onToggle={() => actions.toggleLane(group.key)}
            />
          </div>
        </header>
        {!isCollapsed && (
          <LaneBody
            cards={cards}
            accentColor={safeColor}
            statusOptions={statusOptions}
            isCardMovable={isCardMovable}
            isStatusMovable={isStatusMovable}
            wipLimit={wipLimit}
            actions={actions}
            onAddCard={() => actions.addCard(group.key)}
          />
        )}
      </LaneDropZone>
    );
  }
);

FlatColumn.displayName = 'FlatColumn';

// ─── グループカラム (2階層) ─────────────

export const GroupedColumn: FC<LaneProps> = memo(({ group, isCollapsed, ...laneProps }) => {
  const label = group.label || t('desktop.noStatus');
  const safeColor = resolveSafeHexColor(group.color);
  const hasWipExceeded = group.subColumns.some(({ cards }) =>
    isWipExceeded(cards.length, laneProps.wipLimit)
  );

  return (
    <section
      aria-label={label}
      className={clsx(LANE_CLASS_NAME, 'bg-surface', isCollapsed && COLLAPSED_WIDTH_CLASS_NAME)}
    >
      <header
        className={clsx(
          'flex text-sm font-semibold',
          isCollapsed ? 'min-h-0 flex-1 flex-col' : 'shrink-0',
          !safeColor && 'bg-primary text-primary-fg'
        )}
        style={
          safeColor
            ? { backgroundColor: safeColor, color: getContrastTextColor(safeColor) }
            : undefined
        }
      >
        {/* 横に長いグループの途中までスクロールしても、どのグループかが分かるように左端へ残す */}
        <div
          className={clsx(
            'flex items-center gap-2',
            isCollapsed ? 'min-h-0 flex-col py-1.5' : 'sticky left-0 min-w-0 py-1.5 pr-1.5 pl-4'
          )}
        >
          <h3
            title={label}
            className={clsx(
              'm-0 truncate text-sm font-semibold',
              isCollapsed && ['min-h-0', VERTICAL_LABEL_CLASS_NAME]
            )}
          >
            {label}
          </h3>
          <span className='inline-flex shrink-0 items-center rounded-pill bg-current/15 px-2.5 py-0.5 text-xs font-medium tabular-nums'>
            {group.totalCards}
          </span>
          {isCollapsed && hasWipExceeded && (
            <AlertTriangle
              role='img'
              aria-label={t('desktop.column.wipExceeded', String(laneProps.wipLimit))}
              className='size-4 shrink-0'
              strokeWidth={2}
            />
          )}
          <div
            className={clsx(
              'shrink-0 rounded-control bg-surface print:hidden',
              isCollapsed && 'order-first'
            )}
          >
            <LaneToggle
              label={label}
              isCollapsed={isCollapsed}
              onToggle={() => laneProps.actions.toggleLane(group.key)}
            />
          </div>
        </div>
      </header>
      {!isCollapsed && (
        <div className='flex min-h-0 flex-1 divide-x divide-hairline'>
          {group.subColumns.map((subColumn) => (
            <SubColumn
              key={subColumn.status}
              subColumn={subColumn}
              groupKey={group.key}
              accentColor={safeColor}
              {...laneProps}
            />
          ))}
        </div>
      )}
    </section>
  );
});

GroupedColumn.displayName = 'GroupedColumn';

// ─── SubColumn（グループ内ステータス列） ─────────────

interface SubColumnProps extends Omit<LaneProps, 'group' | 'isCollapsed'> {
  subColumn: KanbanSubColumn;
  /** ドロップ先の識別に使うグループの内部キー */
  groupKey: string;
  accentColor?: string;
}

const SubColumn: FC<SubColumnProps> = memo(
  ({ subColumn, groupKey, wipLimit, actions, ...bodyProps }) => {
    const { status, statusLabel, cards } = subColumn;
    const label = statusLabel || t('desktop.noStatus');

    return (
      <LaneDropZone
        status={status}
        group={groupKey}
        label={label}
        actions={actions}
        className='flex min-h-0 w-64 shrink-0 flex-col snap-start'
      >
        <header className='flex shrink-0 items-center justify-between gap-2 border-b border-hairline bg-bg-subtle px-3 py-2'>
          <h4 title={label} className='m-0 truncate text-xs font-semibold text-fg-muted'>
            {label}
          </h4>
          <LaneCount count={cards.length} wipLimit={wipLimit} />
        </header>
        <LaneBody
          {...bodyProps}
          cards={cards}
          wipLimit={wipLimit}
          actions={actions}
          onAddCard={() => actions.addCard(status, groupKey)}
        />
      </LaneDropZone>
    );
  }
);

SubColumn.displayName = 'SubColumn';
