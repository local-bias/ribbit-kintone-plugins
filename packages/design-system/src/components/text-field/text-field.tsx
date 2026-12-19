import {
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
} from 'react';
import { cn } from '../../lib/cn';

export type FieldWidth = 'xs' | 'sm' | 'md' | 'lg' | 'full';
export type FieldSize = 'sm' | 'md';

/** 入力系コンポーネント（TextField / SelectField / Combobox）共通の幅 */
export const FIELD_WIDTH_CLASS: Record<FieldWidth, string> = {
  xs: 'w-30',
  sm: 'w-45',
  md: 'w-65',
  lg: 'w-90 max-w-full',
  full: 'w-full',
};

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'style' | 'size'> {
  label: string;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  size?: FieldSize;
  /** 入力欄の左端に配置するアイコン・記号等 */
  startAdornment?: ReactNode;
  /** 入力欄の右端に配置するアイコンボタン等（パスワード表示切替など） */
  endAdornment?: ReactNode;
  /** ラベルを常に枠線上端へ配置したい場合 true */
  shrinkLabel?: boolean;
  /** 数値などを等幅数字で揃える場合 true */
  tabularNums?: boolean;
}

/**
 * MUI Outlined 風のフローティングラベル付きテキスト入力。
 *
 * - 影・外側アウトラインなしのクリーンな枠線設計。
 * - フォーカス時はレイアウトシフトなしで 2px のコバルト枠へ切り替わる。
 *
 * @example
 * <TextField label="ボタンラベル" value={label} onChange={(e) => setLabel(e.target.value)} />
 */
const ALWAYS_SHRINK_TYPES = new Set(['date', 'time', 'datetime-local', 'month', 'week']);

export function TextField({
  id: idProp,
  label,
  helperText,
  error,
  width = 'full',
  size = 'md',
  startAdornment,
  endAdornment,
  shrinkLabel,
  tabularNums = false,
  placeholder,
  value,
  defaultValue,
  type = 'text',
  ...rest
}: TextFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;
  const hasError = Boolean(error);
  const hasControlledValue =
    (typeof value === 'string' && value.length > 0) || typeof value === 'number';
  const shouldShrink = shrinkLabel || hasControlledValue || ALWAYS_SHRINK_TYPES.has(type);

  return (
    <div className={cn('flex flex-col gap-1.5', FIELD_WIDTH_CLASS[width])}>
      <div
        className='rb-outlined'
        data-size={size === 'sm' ? 'sm' : undefined}
        data-has-start-adornment={startAdornment ? 'true' : undefined}
        data-has-end-adornment={endAdornment ? 'true' : undefined}
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shouldShrink ? 'true' : undefined}
      >
        {startAdornment && (
          <div className='pointer-events-none absolute top-1/2 left-3 inline-flex -translate-y-1/2 items-center text-sm text-fg-muted'>
            {startAdornment}
          </div>
        )}
        <input
          id={id}
          type={type}
          value={value}
          defaultValue={defaultValue}
          // CSS :placeholder-shown で空判定するため、未指定時は半角スペースを補う
          placeholder={placeholder ?? ' '}
          aria-invalid={hasError || undefined}
          aria-describedby={error || helperText ? messageId : undefined}
          className={cn('rb-outlined-input', tabularNums && 'tabular-nums')}
          {...rest}
        />
        <label htmlFor={id} className='rb-outlined-label'>
          {label}
        </label>
        {endAdornment && (
          <div className='absolute top-1/2 right-1.5 inline-flex -translate-y-1/2 items-center'>
            {endAdornment}
          </div>
        )}
      </div>
      {error ? (
        <p id={messageId} className='m-0 pl-1 text-xs font-medium text-destructive-fg-soft'>
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className='m-0 pl-1 text-xs leading-[1.6] text-fg-muted'>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}

export interface TextareaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className' | 'style'> {
  label: string;
  helperText?: string;
  error?: string;
  width?: FieldWidth;
  shrinkLabel?: boolean;
}

/**
 * MUI Outlined 風のフローティングラベル付き複数行テキスト入力。
 */
export function TextareaField({
  id: idProp,
  label,
  helperText,
  error,
  width = 'full',
  shrinkLabel,
  placeholder,
  value,
  defaultValue,
  ...rest
}: TextareaFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const messageId = `${id}-message`;
  const hasError = Boolean(error);
  const hasControlledValue = typeof value === 'string' && value.length > 0;

  return (
    <div className={cn('flex flex-col gap-1.5', FIELD_WIDTH_CLASS[width])}>
      <div
        className='rb-outlined rb-outlined--multiline'
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shrinkLabel || hasControlledValue ? 'true' : undefined}
      >
        <textarea
          id={id}
          value={value}
          defaultValue={defaultValue}
          placeholder={placeholder ?? ' '}
          aria-invalid={hasError || undefined}
          aria-describedby={error || helperText ? messageId : undefined}
          className='rb-outlined-textarea'
          {...rest}
        />
        <label htmlFor={id} className='rb-outlined-label'>
          {label}
        </label>
      </div>
      {error ? (
        <p id={messageId} className='m-0 pl-1 text-xs font-medium text-destructive-fg-soft'>
          {error}
        </p>
      ) : helperText ? (
        <p id={messageId} className='m-0 pl-1 text-xs leading-[1.6] text-fg-muted'>
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
