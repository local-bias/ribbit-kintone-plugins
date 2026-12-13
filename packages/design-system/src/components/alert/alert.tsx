import { cva, type VariantProps } from 'class-variance-authority';
import { AlertTriangle, CheckCircle2, Info, Sparkles, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

const alertVariants = cva(
  [
    'flex items-start gap-3 rounded-surface border border-hairline border-l-2 px-5 py-4',
    'text-sm leading-[1.65] shadow-elev-1',
  ],
  {
    variants: {
      tone: {
        info: 'border-l-primary bg-primary-wash text-fg',
        success: 'border-l-success bg-success-wash text-success-fg',
        warning: 'border-l-warning bg-warning-wash text-warning-fg',
        destructive: 'border-l-destructive bg-destructive-wash text-destructive-fg-soft',
        highlight: 'border-l-highlight bg-highlight-wash text-highlight-fg',
      },
    },
    defaultVariants: {
      tone: 'info',
    },
  }
);

export type AlertTone = NonNullable<VariantProps<typeof alertVariants>['tone']>;

const DEFAULT_ICONS: Record<AlertTone, ReactNode> = {
  info: <Info className='h-4 w-4 text-primary' strokeWidth={1.75} />,
  success: <CheckCircle2 className='h-4 w-4 text-success-fg' strokeWidth={1.75} />,
  warning: <AlertTriangle className='h-4 w-4 text-warning-fg' strokeWidth={1.75} />,
  destructive: <XCircle className='h-4 w-4 text-destructive-fg-soft' strokeWidth={1.75} />,
  highlight: <Sparkles className='h-4 w-4 text-highlight-fg' strokeWidth={1.75} />,
};

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  /** ドロワー上部バナー等の省スペース表示向け */
  compact?: boolean;
  children?: ReactNode;
}

/**
 * 左端 2px のエッジライン × 透けるウォッシュで構成された共通アラート。
 */
export function Alert({
  tone = 'info',
  title,
  icon,
  action,
  compact = false,
  children,
}: AlertProps) {
  const role = tone === 'destructive' ? 'alert' : 'status';

  return (
    <div
      role={role}
      className={cn(
        alertVariants({ tone }),
        compact && 'items-center px-4 py-2.5 text-xs shadow-none'
      )}
    >
      <span
        className={cn('inline-flex shrink-0 items-center', !compact && 'mt-0.75')}
        aria-hidden='true'
      >
        {icon ?? DEFAULT_ICONS[tone]}
      </span>
      <div className='min-w-0 flex-1'>
        {title && <div className='font-semibold leading-[1.5]'>{title}</div>}
        {children && <div className={cn(title && 'mt-1')}>{children}</div>}
        {!compact && action && <div className='mt-3'>{action}</div>}
      </div>
      {compact && action && <div className='shrink-0'>{action}</div>}
    </div>
  );
}
