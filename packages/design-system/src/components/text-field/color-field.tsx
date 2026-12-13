import { Slash } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../../lib/cn';
import { type FieldSize, type FieldWidth, TextField } from './text-field';

/** CSS の 3・4・6・8 桁の HEX を、アルファ値を保ったまま 6・8 桁に展開する。 */
export function normalizeHexColor(value: string): string | undefined {
  const hex = value.trim().toLowerCase();
  if (!/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(hex)) return undefined;
  return hex.length <= 5 ? hex.replace(/[\da-f]/g, '$&$&') : hex;
}

export interface ColorFieldProps {
  label: string;
  value: string;
  /** 入力途中の文字列もそのまま通知する。色として使う前に normalizeHexColor で検証する。 */
  onValueChange: (value: string) => void;
  pickerLabel?: string;
  invalidMessage?: string;
  disabled?: boolean;
  size?: FieldSize;
  width?: FieldWidth;
}

/** HEX 入力とネイティブのカラーピッカーを一つの欄にまとめる。 */
export function ColorField({
  label,
  value,
  onValueChange,
  pickerLabel = `${label}のカラーピッカー`,
  invalidMessage = '「#」に続けて3、4、6、8桁の16進数を入力してください。',
  disabled = false,
  size,
  width,
}: ColorFieldProps) {
  const [editing, setEditing] = useState(false);
  const hex = normalizeHexColor(value);
  return (
    <TextField
      label={label}
      value={value}
      size={size}
      width={width}
      disabled={disabled}
      tabularNums
      spellCheck={false}
      autoComplete='off'
      onBlur={() => setEditing(false)}
      error={!hex && !editing ? invalidMessage : undefined}
      onChange={(event) => {
        setEditing(true);
        onValueChange(event.currentTarget.value);
      }}
      endAdornment={
        <span
          className={cn(
            'relative grid size-8 place-items-center rounded-control border border-border',
            'has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-primary',
            disabled ? 'opacity-50' : 'hover:border-border-strong',
            hex?.length === 9 && 'rb-color-checkerboard'
          )}
        >
          {hex ? (
            <span
              aria-hidden='true'
              className='absolute inset-0 rounded-control forced-color-adjust-none'
              style={{ backgroundColor: hex }}
            />
          ) : (
            <Slash className='size-4 text-fg-muted' aria-hidden='true' />
          )}
          <input
            type='color'
            aria-label={pickerLabel}
            disabled={disabled}
            // 入力途中でもピッカーを再マウントせず、最後に有効だった色から編集できるようにする。
            ref={(input) => {
              const rgb = hex?.slice(0, 7);
              if (input && rgb && input.value !== rgb) input.value = rgb;
            }}
            onChange={(event) => onValueChange(event.currentTarget.value + (hex?.slice(7) ?? ''))}
            className='absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed'
          />
        </span>
      }
    />
  );
}
