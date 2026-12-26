import { Badge, type BadgeTone, IconButton } from '@repo/design-system';
import { clsx } from 'clsx';
import { useAtomValue } from 'jotai';
import { selectAtom } from 'jotai/utils';
import { AlertCircle, AlertTriangle, Clock, EllipsisVertical, Flag, User } from 'lucide-react';
import { type FC, type MouseEvent, memo, type ReactNode, useMemo } from 'react';
import { getContrastTextColor, resolveSafeHexColor } from '@/lib/color';
import { t } from '@/lib/i18n';
import { getRecordUrl } from '@/lib/record-url';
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

/** 右クリックメニューを、ボタンの位置で開く */
function openCardMenu(event: MouseEvent<HTMLButtonElement>): void {
  const { left, bottom } = event.currentTarget.getBoundingClientRect();
  event.currentTarget.dispatchEvent(
    new window.MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: bottom,
    })
  );
}

/** 優先度のバッジ。値はユーザーが自由に決められるため、長くてもカードからはみ出させない */
const PriorityBadge: FC<{ priority: string; color?: string }> = ({ priority, color }) => (
  <span
    className={clsx(
      'inline-flex max-w-full items-center gap-1 rounded-control px-2 py-0.5 text-2xs font-semibold tracking-[0.02em] leading-[1.5]',
      !color && 'border border-border bg-surface-subtle text-fg-muted'
    )}
    style={color ? { backgroundColor: color, color: getContrastTextColor(color) } : undefined}
  >
    <Flag className='size-3 shrink-0' strokeWidth={2} aria-hidden='true' />
    <span className='wrap-anywhere'>{priority}</span>
  </span>
);

const AssigneeChip: FC<{ name: string; isUnassigned?: boolean }> = ({
  name,
  isUnassigned = false,
}) => (
  <span
    className={clsx(
      'inline-flex max-w-full items-center gap-1 rounded-pill border border-hairline bg-surface-subtle px-2 py-0.5 text-2xs font-medium',
      isUnassigned ? 'text-fg-subtle' : 'text-fg-muted'
    )}
  >
    <User className='size-3 shrink-0 text-fg-subtle' strokeWidth={1.75} aria-hidden='true' />
    <span className='wrap-anywhere'>{name}</span>
  </span>
);

interface KanbanCardProps {
  card: KanbanCardType;
  accentColor?: string;
  isCardMovable?: boolean;
}

export const KanbanCard: FC<KanbanCardProps> = memo(
  ({ card, accentColor, isCardMovable = true }) => {
    // 自身がドラッグ中のカードかどうかのみ購読（他カードのドラッグ状態変化では再描画されない）
    const isDraggingAtom = useMemo(
      () => selectAtom(draggingCardIdAtom, (id) => id === card.id),
      [card.id]
    );
    const isDragging = useAtomValue(isDraggingAtom);
    // 担当者フィールドが未設定の場合は「未割当」を含む担当者欄自体を表示しない
    const hasAssigneeField = useAtomValue(hasAssigneeFieldAtom);

    const safeAccentColor = resolveSafeHexColor(accentColor);
    const title = card.title || `#${card.id}`;
    const filledExtraFields = card.extraFields.filter((field) => field.value !== '');

    return (
      <article
        className={clsx(
          'relative rounded-control border bg-surface py-2.5 pr-3 pl-4 select-none',
          'motion-safe:transition-[border-color,box-shadow,opacity] duration-150 ease-[var(--rb-ease)]',
          isCardMovable && 'cursor-grab active:cursor-grabbing',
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

        <div className='mb-1.5 flex items-start gap-1'>
          {/* クリックできる範囲を ::after でカード全体に広げる。ドラッグはリンクではなくカードに受けさせる */}
          <a
            href={getRecordUrl(card.id)}
            target='_blank'
            rel='noopener'
            draggable={false}
            title={title}
            className={clsx(
              'min-w-0 flex-1 text-sm font-semibold leading-[1.4] text-fg no-underline outline-none [-webkit-touch-callout:none]',
              'after:absolute after:inset-0 after:rounded-control focus-visible:after:shadow-focus',
              isCardMovable ? 'cursor-[inherit]' : 'cursor-pointer'
            )}
          >
            <span className='line-clamp-3 wrap-anywhere'>{title}</span>
          </a>
          <div className='relative -mt-1.5 -mr-2 shrink-0 print:hidden'>
            <IconButton
              size='sm'
              aria-label={t('desktop.card.contextMenuLabel')}
              aria-haspopup='menu'
              onClick={openCardMenu}
            >
              <EllipsisVertical className='size-4' strokeWidth={1.75} aria-hidden='true' />
            </IconButton>
          </div>
        </div>

        {(card.priority || card.deadlineBucket !== 'none') && (
          <div className='mb-1.5 flex flex-wrap gap-1.5'>
            {card.priority && (
              <PriorityBadge
                priority={card.priority}
                color={resolveSafeHexColor(card.priorityColor)}
              />
            )}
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
          <div className='mb-2 line-clamp-2 wrap-anywhere text-xs leading-[1.45] text-fg-muted'>
            {card.description}
          </div>
        )}

        {filledExtraFields.length > 0 && (
          <div className='flex flex-col gap-0.5'>
            {filledExtraFields.map((field) => (
              <div
                key={`${field.label}:${field.value}`}
                className='line-clamp-3 wrap-anywhere text-2xs leading-[1.45] text-fg-muted'
              >
                <span className='font-semibold text-fg-body'>{field.label}: </span>
                <span>{field.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className='mt-2 flex items-center justify-between gap-2'>
          {hasAssigneeField && (
            <div className='flex min-w-0 flex-wrap gap-1'>
              {card.assignees.length > 0 ? (
                card.assignees.map((name) => <AssigneeChip key={name} name={name} />)
              ) : (
                <AssigneeChip name={t('desktop.noAssignee')} isUnassigned />
              )}
            </div>
          )}
          <span className='ml-auto shrink-0 font-mono text-2xs font-medium text-fg-subtle tabular-nums'>
            #{card.id}
          </span>
        </div>
      </article>
    );
  }
);

KanbanCard.displayName = 'KanbanCard';
