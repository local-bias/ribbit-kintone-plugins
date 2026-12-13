import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { cn } from '../../lib/cn';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold',
    'rounded-control tracking-[0.01em] leading-none select-none cursor-pointer',
    'transition-[background-color,border-color,box-shadow,color] duration-150 ease-[var(--rb-ease)]',
    'focus-visible:outline-none focus-visible:shadow-focus',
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
        sm: 'h-(--rb-control-h-sm) px-3.5 text-xs',
        md: 'h-(--rb-control-h-md) px-5.5 text-sm',
        lg: 'h-(--rb-control-h-lg) px-7 text-md',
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
  ref?: Ref<HTMLButtonElement>;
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
  ref,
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
      ref={ref}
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

export interface LinkButtonProps
  extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'className' | 'style'> {
  ref?: Ref<HTMLAnchorElement>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  startIcon?: ReactNode;
  endIcon?: ReactNode;
}

/**
 * `Button` と同一ビジュアルのリンク（`<a>`）。画面遷移や新規タブ展開に使用する。
 */
export function LinkButton({
  ref,
  variant = 'outline',
  size = 'md',
  fullWidth = false,
  startIcon,
  endIcon,
  children,
  ...rest
}: LinkButtonProps) {
  return (
    <a
      ref={ref}
      className={cn(buttonVariants({ variant, size, fullWidth }), 'no-underline')}
      {...rest}
    >
      {startIcon && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {startIcon}
        </span>
      )}
      <span>{children}</span>
      {endIcon && (
        <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
          {endIcon}
        </span>
      )}
    </a>
  );
}

const iconButtonVariants = cva(
  [
    'inline-flex items-center justify-center rounded-control border border-transparent',
    'transition-[background-color,color,box-shadow] duration-150 ease-[var(--rb-ease)]',
    'cursor-pointer select-none',
    'focus-visible:outline-none focus-visible:shadow-focus',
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
        sm: 'size-8',
        md: 'size-10',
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
  ref?: Ref<HTMLButtonElement>;
  /** アクセシビリティのため必須 */
  'aria-label': string;
  tone?: 'neutral' | 'destructive';
  size?: 'sm' | 'md';
}

/**
 * アイコン専用ボタン。必ず `aria-label` を指定する。
 */
export function IconButton({
  ref,
  tone = 'neutral',
  size = 'md',
  type = 'button',
  children,
  ...rest
}: IconButtonProps) {
  return (
    <button ref={ref} type={type} className={cn(iconButtonVariants({ tone, size }))} {...rest}>
      {children}
    </button>
  );
}
