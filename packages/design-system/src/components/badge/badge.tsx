import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

const badgeVariants = cva(
  [
    'inline-flex items-center gap-1 whitespace-nowrap border rounded-control',
    'px-2 py-[2px] text-[11px] font-semibold tracking-[0.02em] leading-[1.5] tabular-nums',
  ],
  {
    variants: {
      tone: {
        neutral: 'border-border bg-surface-subtle text-fg-muted',
        primary: 'border-primary-border bg-primary-wash text-primary',
        success: 'border-success-border bg-success-wash text-success-fg',
        warning: 'border-warning-border bg-warning-wash text-warning-fg',
        destructive: 'border-destructive-border bg-destructive-wash text-destructive-fg-soft',
        highlight: 'border-highlight-border bg-highlight-wash text-highlight-fg',
      },
      mono: {
        true: 'font-mono',
        false: '',
      },
    },
    defaultVariants: {
      tone: 'neutral',
      mono: false,
    },
  }
);

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>;

export interface BadgeProps {
  tone?: BadgeTone;
  mono?: boolean;
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * 状態・メタ情報を示す共通バッジ（Tinted Wash + 繊細ボーダー）。
 */
export function Badge({ tone = 'neutral', mono = false, icon, children }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, mono }))}>
      {icon && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {icon}
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
