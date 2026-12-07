import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '../../lib/cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold',
    'rounded-control tracking-[0.01em] leading-none select-none cursor-pointer',
    'transition-[background-color,border-color,box-shadow,color] duration-150 ease-[var(--rb-ease)]',
    'focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--rb-ring)]',
    'disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none',
  ],
  {
    variants: {
      variant: {
        primary: [
          'border-0 bg-primary text-primary-fg shadow-elev-primary',
          'hover:enabled:bg-primary-hover hover:enabled:shadow-elev-primary-hover',
          'active:enabled:bg-primary-active active:enabled:shadow-elev-1',
        ],
        'primary-outline': [
          'border border-primary-border bg-surface text-primary shadow-elev-1',
          'hover:enabled:bg-primary-wash hover:enabled:border-primary hover:enabled:shadow-elev-2',
          'active:enabled:bg-primary-wash-active active:enabled:shadow-none',
        ],
        outline: [
          'border border-border bg-surface text-fg-body shadow-elev-1',
          'hover:enabled:border-border-strong hover:enabled:text-fg hover:enabled:shadow-elev-2',
          'active:enabled:bg-surface-hover active:enabled:shadow-none',
        ],
        ghost: [
          'border border-transparent bg-transparent text-fg-muted',
          'hover:enabled:bg-primary-wash hover:enabled:text-primary',
          'active:enabled:bg-primary-wash-active',
        ],
        destructive: [
          'border-0 bg-destructive text-destructive-fg shadow-elev-destructive',
          'hover:enabled:bg-destructive-hover',
          'active:enabled:shadow-elev-1',
        ],
        'destructive-outline': [
          'border border-destructive-border bg-surface text-destructive-fg-soft shadow-elev-1',
          'hover:enabled:bg-destructive-wash hover:enabled:border-destructive hover:enabled:shadow-elev-2',
          'active:enabled:shadow-none',
        ],
      },
      size: {
        sm: 'h-[var(--rb-control-h-sm)] px-[14px] text-[12px]',
        md: 'h-[var(--rb-control-h-md)] px-[22px] text-[13.5px]',
        lg: 'h-[var(--rb-control-h-lg)] px-[28px] text-[14.5px]',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      fullWidth: false,
    },
  }
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>;

export interface ButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  loading?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

/**
 * 共通ボタン（Closed Variant API）。
 *
 * - 位置移動アニメーションは行わず、背景色と影の変化のみで静かに応答する。
 * - `variant` と `size` のみで見た目を制御する。
 *
 * @example
 * <Button variant="primary" size="lg" onClick={onSave}>設定を保存</Button>
 */
export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  startIcon,
  endIcon,
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size, fullWidth }))}
      {...rest}
    >
      {loading ? (
        <Loader2 className='h-4 w-4 shrink-0 animate-spin' strokeWidth={1.75} aria-hidden='true' />
      ) : (
        startIcon && (
          <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
            {startIcon}
          </span>
        )
      )}
      <span>{children}</span>
      {endIcon && !loading && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {endIcon}
        </span>
      )}
    </button>
  );
}

const iconButtonVariants = cva(
  [
    'inline-flex items-center justify-center rounded-control border border-transparent',
    'transition-[background-color,color,box-shadow] duration-150 ease-[var(--rb-ease)]',
    'cursor-pointer select-none',
    'focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--rb-ring)]',
    'disabled:opacity-45 disabled:cursor-not-allowed',
  ],
  {
    variants: {
      tone: {
        neutral: 'text-fg-muted hover:enabled:bg-primary-wash hover:enabled:text-primary',
        destructive:
          'text-fg-muted hover:enabled:bg-destructive-wash hover:enabled:text-destructive-fg-soft',
      },
      size: {
        sm: 'h-[32px] w-[32px]',
        md: 'h-[40px] w-[40px]',
      },
    },
    defaultVariants: {
      tone: 'neutral',
      size: 'md',
    },
  }
);

export interface IconButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'style'> {
  /** アクセシビリティのため必須 */
  'aria-label': string;
  tone?: 'neutral' | 'destructive';
  size?: 'sm' | 'md';
}

/**
 * アイコン専用ボタン。必ず `aria-label` を指定する。
 */
export function IconButton({
  tone = 'neutral',
  size = 'md',
  type = 'button',
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button type={type} className={cn(iconButtonVariants({ tone, size }))} {...rest}>
      {children}
    </button>
  );
}
