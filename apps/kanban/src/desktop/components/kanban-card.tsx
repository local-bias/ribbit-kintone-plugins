import { Badge, type BadgeTone } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { AlertCircle, AlertTriangle, Clock, Flag, User } from 'lucide-react';
import { type FC, type KeyboardEvent, memo, type ReactNode, useMemo } from 'react';
import { getContrastTextColor, resolveSafeHexColor } from '@/lib/color';
import { t } from '@/lib/i18n';
import type { DeadlineBucket, KanbanCard as KanbanCardType } from '../hooks/use-kanban-layout';
import { draggingCardIdAtom, hasAssigneeFieldAtom } from '../public-state';

function getDeadlineBadgeTone(bucket: DeadlineBucket): BadgeTone {
  switch (bucket) {
    case 'overdue':
      return 'destructive';
    case 'today':
    case 'soon':
      return 'warning';
    default:
      return 'neutral';
  }
}

function getDeadlineBadgeIcon(bucket: DeadlineBucket): ReactNode {
  switch (bucket) {
    case 'overdue':
      return <AlertTriangle className='size-3' strokeWidth={2} />;
    case 'today':
      return <AlertCircle className='size-3' strokeWidth={2} />;
    default:
      return <Clock className='size-3' strokeWidth={1.75} />;
  }
}

/** 期限の表示ラベルを生成 */
function formatDeadlineLabel(
  deadline: string,
  bucket: DeadlineBucket,
  daysLeft: number | null
): string {
  const datePart = deadline.length >= 10 ? deadline.slice(0, 10) : deadline;
  if (bucket === 'overdue') {
    return `${datePart} (${t('desktop.card.deadline.overdue')})`;
  }
  if (bucket === 'today') {
    return t('desktop.card.deadline.today');
  }
  if (bucket === 'soon' && daysLeft !== null) {
    return `${datePart} (${t('desktop.card.deadline.soon', String(daysLeft))})`;
  }
  return datePart;
}

interface KanbanCardProps {
  card: KanbanCardType;
  accentColor?: string;
  isCardMovable?: boolean;
  onClick?: (card: KanbanCardType) => void;
}

export const KanbanCard: FC<KanbanCardProps> = memo(
  ({ card, accentColor, isCardMovable = true, onClick }) => {
    // 自身がドラッグ中のカードかどうかのみ購読（他カードのドラッグ状態変化では再描画されない）
    const isDraggingAtom = useMemo(
      () => selectAtom(draggingCardIdAtom, (id) => id === card.id),
      [card.id]
    );
    const isDragging = useAtomValue(isDraggingAtom);
    // 担当者フィールドが未設定の場合は「未割当」を含む担当者欄自体を表示しない
    const hasAssigneeField = useAtomValue(hasAssigneeFieldAtom);

    const safeAccentColor = resolveSafeHexColor(accentColor);
    const safePriorityColor = resolveSafeHexColor(card.priorityColor);

    const handleClick = () => {
      onClick?.(card);
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onClick?.(card);
      }
    };

    return (
      // biome-ignore lint/a11y/useSemanticElements: カード全体がブロックレイアウト＋ドラッグ対象のため div に role="button" とキーボード操作を付与する
      <div
        role='button'
        tabIndex={0}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={clsx(
          'relative rounded-control border bg-surface py-3 pr-3.5 pl-4.5 select-none outline-none',
          'motion-safe:transition-[border-color,box-shadow,opacity] duration-150 ease-[var(--rb-ease)]',
          'focus-visible:shadow-focus',
          isCardMovable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
          isDragging
            ? 'border-dashed border-primary-border opacity-45 shadow-none'
            : 'border-hairline shadow-elev-1 hover:border-border hover:shadow-elev-2'
        )}
      >
        <span
          aria-hidden='true'
          className={clsx(
            'absolute top-2 bottom-2 left-0 w-1 rounded-r-control',
            !safeAccentColor && 'bg-border-strong'
          )}
          style={safeAccentColor ? { backgroundColor: safeAccentColor } : undefined}
        />

        <div className='mb-1 break-words text-sm font-semibold leading-[1.4] text-fg'>
          {card.title || `#${card.id}`}
        </div>

        {(card.priority || card.deadlineBucket !== 'none') && (
          <div className='mb-1.5 flex flex-wrap gap-1.5'>
            {card.priority &&
              (safePriorityColor ? (
                <span
                  className='inline-flex items-center gap-1 rounded-control px-2 py-0.5 text-2xs font-semibold tracking-[0.02em] leading-[1.5]'
                  style={{
                    backgroundColor: safePriorityColor,
                    color: getContrastTextColor(safePriorityColor),
                  }}
                >
                  <Flag className='size-3 shrink-0' strokeWidth={2} aria-hidden='true' />
                  <span>{card.priority}</span>
                </span>
              ) : (
                <Badge tone='neutral' icon={<Flag className='size-3' strokeWidth={1.75} />}>
                  {card.priority}
                </Badge>
              ))}
            {card.deadlineBucket !== 'none' && (
              <Badge
                tone={getDeadlineBadgeTone(card.deadlineBucket)}
                icon={getDeadlineBadgeIcon(card.deadlineBucket)}
              >
                {formatDeadlineLabel(card.deadline, card.deadlineBucket, card.deadlineDaysLeft)}
              </Badge>
            )}
          </div>
        )}

        {card.description && (
          <div className='mb-2 line-clamp-2 break-words text-xs leading-[1.45] text-fg-muted'>
            {card.description}
          </div>
        )}

        {card.extraFields.length > 0 && (
          <div className='flex flex-col gap-0.5'>
            {card.extraFields.map((field) => (
              <div
                key={`${field.label}:${field.value}`}
                className='text-2xs leading-[1.45] text-fg-muted'
              >
                <span className='font-semibold text-fg-body'>{field.label}: </span>
                <span>{field.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className='mt-2 flex items-center justify-between gap-2'>
          {hasAssigneeField && (
            <div className='flex flex-wrap gap-1'>
              {card.assignees.length > 0 ? (
                card.assignees.map((name) => (
                  <span
                    key={name}
                    className='inline-flex items-center gap-1 rounded-pill border border-hairline bg-surface-subtle px-2 py-0.5 text-2xs font-medium text-fg-muted'
                  >
                    <User
                      className='size-3 shrink-0 text-fg-subtle'
                      strokeWidth={1.75}
                      aria-hidden='true'
                    />
                    <span>{name}</span>
                  </span>
                ))
              ) : (
                <span className='inline-flex items-center gap-1 rounded-pill border border-hairline bg-surface-subtle px-2 py-0.5 text-2xs font-medium text-fg-subtle'>
                  <User className='size-3 shrink-0' strokeWidth={1.75} aria-hidden='true' />
                  <span>{t('desktop.noAssignee')}</span>
                </span>
              )}
            </div>
          )}
          <span className='ml-auto font-mono text-2xs font-medium text-fg-subtle tabular-nums'>
            #{card.id}
          </span>
        </div>
      </div>
    );
  }
);

KanbanCard.displayName = 'KanbanCard';
