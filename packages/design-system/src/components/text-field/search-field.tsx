import { Search, X } from 'lucide-react';
import { type KeyboardEvent, useId, useRef } from 'react';
import { cn } from '../../lib/cn';
import { FIELD_WIDTH_CLASS, type FieldSize, type FieldWidth } from './text-field';

export interface SearchFieldProps {
  id?: string;
  name?: string;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  'aria-label'?: string;
  clearLabel?: string;
  disabled?: boolean;
  size?: FieldSize;
  width?: FieldWidth;
}

/**
 * ツールバーや絞り込みヘッダー向けのコンパクトな検索入力フィールド。
 *
 * - `size="sm"` / `"md"` で `Button` と高さを揃え、左端に虫眼鏡アイコン・右端にクリアボタンを備える。
 * - 入力中に `Escape` を押すと入力内容をクリアする。
 */
export function SearchField({
  id: idProp,
  name,
  value,
  onValueChange,
  placeholder = '検索...',
  'aria-label': ariaLabel,
  clearLabel = '検索をクリア',
  disabled = false,
  size = 'sm',
  width = 'md',
}: SearchFieldProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const showClear = !disabled && value.length > 0;

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape' && value.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      onValueChange('');
    }
  };

  const handleClear = () => {
    onValueChange('');
    inputRef.current?.focus();
  };

  return (
    <div className={cn('max-w-full', FIELD_WIDTH_CLASS[width])}>
      <div
        className='rb-search-control'
        data-size={size === 'sm' ? 'sm' : undefined}
        data-disabled={disabled ? 'true' : undefined}
      >
        <span
          aria-hidden='true'
          className='pointer-events-none ml-2.5 inline-flex shrink-0 items-center text-fg-subtle'
        >
          <Search className='size-4' strokeWidth={1.75} />
        </span>
        <input
          ref={inputRef}
          id={id}
          name={name}
          type='search'
          value={value}
          disabled={disabled}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          autoComplete='off'
          onChange={(event) => onValueChange(event.currentTarget.value)}
          onKeyDown={handleKeyDown}
          className='h-full min-w-0 flex-1 border-0 bg-transparent px-2 text-sm text-fg outline-none placeholder:text-fg-subtle disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:hidden'
        />
        {showClear && (
          <button
            type='button'
            aria-label={clearLabel}
            onClick={handleClear}
            className='mr-1 inline-flex size-6.5 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg focus-visible:outline-none focus-visible:shadow-focus'
          >
            <X className='size-3.5' strokeWidth={2} aria-hidden='true' />
          </button>
        )}
      </div>
    </div>
  );
}
