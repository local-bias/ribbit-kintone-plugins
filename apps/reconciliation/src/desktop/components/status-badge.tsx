import clsx from 'clsx';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Copy,
  FileMinus2,
  FilePlus2,
  SlidersHorizontal,
} from 'lucide-react';
import type { FC } from 'react';
import type { DiscrepancyStatus } from '@/lib/reconciliation-engine';

interface StatusBadgeProps {
  status: DiscrepancyStatus;
  sourceLabel?: string;
  targetLabel?: string;
  compact?: boolean;
}

export const getStatusDisplayLabel = (
  status: DiscrepancyStatus,
  sourceLabel = '照合元',
  targetLabel = '照合先'
): string => {
  switch (status) {
    case 'matched':
      return '完全一致';
    case 'within_tolerance':
      return '許容誤差内';
    case 'value_mismatch':
      return '値不一致';
    case 'source_only':
      return `${sourceLabel}のみ`;
    case 'target_only':
      return `${targetLabel}のみ`;
    case 'duplicate_key':
      return 'キー重複';
  }
};

const STATUS_STYLE: Record<DiscrepancyStatus, string> = {
  matched:
    'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  within_tolerance:
    'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
  value_mismatch:
    'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
  source_only:
    'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  target_only:
    'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
  duplicate_key:
    'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
};

const StatusIcon: FC<{ status: DiscrepancyStatus; className?: string }> = ({
  status,
  className,
}) => {
  switch (status) {
    case 'matched':
      return <CheckCircle2 className={className} aria-hidden='true' />;
    case 'within_tolerance':
      return <SlidersHorizontal className={className} aria-hidden='true' />;
    case 'value_mismatch':
      return <AlertCircle className={className} aria-hidden='true' />;
    case 'source_only':
      return <FileMinus2 className={className} aria-hidden='true' />;
    case 'target_only':
      return <FilePlus2 className={className} aria-hidden='true' />;
    case 'duplicate_key':
      return <Copy className={className} aria-hidden='true' />;
    default:
      return <AlertTriangle className={className} aria-hidden='true' />;
  }
};

export const StatusBadge: FC<StatusBadgeProps> = ({
  status,
  sourceLabel,
  targetLabel,
  compact = false,
}) => {
  const label = getStatusDisplayLabel(status, sourceLabel, targetLabel);
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap',
        compact ? 'px-1.5 py-0.5 text-xs' : 'px-2.5 py-1 text-xs',
        STATUS_STYLE[status]
      )}
    >
      <StatusIcon status={status} className='w-3.5 h-3.5 shrink-0' />
      <span>{label}</span>
    </span>
  );
};
