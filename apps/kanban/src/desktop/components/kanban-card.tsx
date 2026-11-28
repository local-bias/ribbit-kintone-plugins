import styled from '@emotion/styled';
import { useAtomValue } from '@repo/jotai';
import { selectAtom } from '@repo/jotai/utils';
import { type FC, memo, useMemo } from 'react';
import { t } from '@/lib/i18n';
import type { DeadlineBucket, KanbanCard as KanbanCardType } from '../hooks/use-kanban-layout';
import { draggingCardIdAtom, hasAssigneeFieldAtom } from '../public-state';

const CardWrapper = styled.div<{ accentColor?: string; isDragging?: boolean }>`
  position: relative;
  background: #ffffff;
  border-radius: 6px;
  padding: 12px 14px 12px 18px;
  cursor: grab;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
  box-shadow:
    0 1px 3px rgba(0, 0, 0, 0.06),
    0 1px 2px rgba(0, 0, 0, 0.04);
  border: 1px solid #f1f5f9;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 8px;
    bottom: 8px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: ${({ accentColor }) => accentColor ?? '#e2e8f0'};
  }

  &:hover {
    box-shadow:
      0 4px 6px -1px rgba(0, 0, 0, 0.07),
      0 2px 4px -2px rgba(0, 0, 0, 0.07);
    transform: translateY(-2px);
    border-color: #e2e8f0;
  }

  &:active {
    cursor: grabbing;
    box-shadow:
      0 10px 15px -3px rgba(0, 0, 0, 0.08),
      0 4px 6px -4px rgba(0, 0, 0, 0.08);
    transform: translateY(-3px);
  }

  ${({ isDragging }) =>
    isDragging &&
    `
    opacity: 0.4;
    transform: scale(0.97);
    border-style: dashed;
    border-color: #93c5fd;
    box-shadow: none;
    &:hover {
      transform: scale(0.97);
      box-shadow: none;
    }
  `}
`;

const CardTitle = styled.div`
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 4px;
  word-break: break-word;
  line-height: 1.4;
`;

const CardDescription = styled.div`
  font-size: 12px;
  color: #64748b;
  margin-bottom: 8px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
  line-height: 1.45;
`;

const CardFooter = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
`;

const AssigneeBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: #64748b;
  background: #f1f5f9;
  border-radius: 12px;
  padding: 2px 8px;
  font-weight: 500;
`;

const AssigneeList = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
`;

const ExtraField = styled.div`
  font-size: 11px;
  color: #64748b;
  margin-top: 3px;
  line-height: 1.4;
`;

const ExtraFieldLabel = styled.span`
  font-weight: 600;
  color: #475569;
`;

const RecordId = styled.span`
  /* 担当者欄が非表示のときも右端に寄せる */
  margin-left: auto;
  font-size: 10px;
  color: #94a3b8;
  font-weight: 500;
`;

const BadgeRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
`;

const PriorityBadge = styled.span<{ bgColor: string }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  color: ${({ bgColor }) => getContrastColor(bgColor)};
  background: ${({ bgColor }) => bgColor};
  border-radius: 4px;
  padding: 2px 8px;
  letter-spacing: 0.02em;
`;

const DeadlineBadge = styled.span<{ bucket: DeadlineBucket }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 4px;
  padding: 2px 8px;
  ${({ bucket }) => {
    switch (bucket) {
      case 'overdue':
        return 'background: #fee2e2; color: #b91c1c; border: 1px solid #fecaca;';
      case 'today':
        return 'background: #ffedd5; color: #c2410c; border: 1px solid #fed7aa;';
      case 'soon':
        return 'background: #fef3c7; color: #a16207; border: 1px solid #fde68a;';
      case 'future':
        return 'background: #f1f5f9; color: #475569; border: 1px solid #e2e8f0;';
      default:
        return 'background: #f1f5f9; color: #94a3b8; border: 1px solid #e2e8f0;';
    }
  }}
`;

/** 背景色に対して視認性の高い文字色を返す（簡易 WCAG 準拠） */
function getContrastColor(hex: string): string {
  if (!hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) return '#ffffff';
  const full = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6 ? '#1e293b' : '#ffffff';
}

/** 期限の表示ラベルを生成 */
function formatDeadlineLabel(
  deadline: string,
  bucket: DeadlineBucket,
  daysLeft: number | null
): string {
  const datePart = deadline.length >= 10 ? deadline.slice(0, 10) : deadline;
  if (bucket === 'overdue') {
    return `⏰ ${datePart} (${t('desktop.card.deadline.overdue')})`;
  }
  if (bucket === 'today') {
    return `⏰ ${t('desktop.card.deadline.today')}`;
  }
  if (bucket === 'soon' && daysLeft !== null) {
    return `⏰ ${datePart} (${t('desktop.card.deadline.soon', String(daysLeft))})`;
  }
  return `⏰ ${datePart}`;
}

interface KanbanCardProps {
  card: KanbanCardType;
  accentColor?: string;
  onClick?: (card: KanbanCardType) => void;
}

export const KanbanCard: FC<KanbanCardProps> = memo(({ card, accentColor, onClick }) => {
  // 自身がドラッグ中のカードかどうかのみ購読（他カードのドラッグ状態変化では再描画されない）
  const isDraggingAtom = useMemo(
    () => selectAtom(draggingCardIdAtom, (id) => id === card.id),
    [card.id]
  );
  const isDragging = useAtomValue(isDraggingAtom);
  // 担当者フィールドが未設定の場合は「未割当」を含む担当者欄自体を表示しない
  const hasAssigneeField = useAtomValue(hasAssigneeFieldAtom);

  const handleClick = () => {
    onClick?.(card);
  };

  return (
    <CardWrapper accentColor={accentColor} isDragging={isDragging} onClick={handleClick}>
      <CardTitle>{card.title || `#${card.id}`}</CardTitle>
      {(card.priority || card.deadlineBucket !== 'none') && (
        <BadgeRow>
          {card.priority && (
            <PriorityBadge bgColor={card.priorityColor || '#64748b'}>{card.priority}</PriorityBadge>
          )}
          {card.deadlineBucket !== 'none' && (
            <DeadlineBadge bucket={card.deadlineBucket}>
              {formatDeadlineLabel(card.deadline, card.deadlineBucket, card.deadlineDaysLeft)}
            </DeadlineBadge>
          )}
        </BadgeRow>
      )}
      {card.description && <CardDescription>{card.description}</CardDescription>}
      {card.extraFields.length > 0 && (
        <div>
          {card.extraFields.map((field, i) => (
            <ExtraField key={i}>
              <ExtraFieldLabel>{field.label}: </ExtraFieldLabel>
              {field.value}
            </ExtraField>
          ))}
        </div>
      )}
      <CardFooter>
        {hasAssigneeField && (
          <AssigneeList>
            {card.assignees.length > 0 ? (
              card.assignees.map((name, i) => <AssigneeBadge key={i}>{name}</AssigneeBadge>)
            ) : (
              <AssigneeBadge>{t('desktop.noAssignee')}</AssigneeBadge>
            )}
          </AssigneeList>
        )}
        <RecordId>#{card.id}</RecordId>
      </CardFooter>
    </CardWrapper>
  );
});

KanbanCard.displayName = 'KanbanCard';
