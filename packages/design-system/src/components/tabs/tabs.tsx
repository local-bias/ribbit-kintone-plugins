import { type KeyboardEvent, type ReactNode, useId, useRef } from 'react';
import { cn } from '../../lib/cn';

export interface TabItem<T extends string = string> {
  value: T;
  label: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  value: T;
  onValueChange: (value: T) => void;
  items: readonly TabItem<T>[];
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  'aria-label'?: string;
}

/**
 * WAI-ARIA Tabs パターンに準拠した水平タブバー。
 *
 * - ArrowLeft / ArrowRight / Home / End によるキーボード移動と roving tabindex を提供する。
 * - 下線の 2px コバルトアクセントで選択状態を示し、任意でアイコン・件数バッジを添えられる。
 */
export function Tabs<T extends string = string>({
  value,
  onValueChange,
  items,
  fullWidth = false,
  size = 'md',
  'aria-label': ariaLabel,
}: TabsProps<T>) {
  const baseId = useId();
  const buttonRefs = useRef<Map<T, HTMLButtonElement>>(new Map());

  const enabledItems = items.filter((item) => !item.disabled);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentValue: T) => {
    if (enabledItems.length <= 1) {
      return;
    }
    const currentIndex = enabledItems.findIndex((item) => item.value === currentValue);
    if (currentIndex === -1) {
      return;
    }

    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % enabledItems.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + enabledItems.length) % enabledItems.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = enabledItems.length - 1;
    }

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    const target = enabledItems[nextIndex];
    if (!target) {
      return;
    }
    onValueChange(target.value);
    buttonRefs.current.get(target.value)?.focus();
  };

  return (
    <div
      role='tablist'
      aria-label={ariaLabel}
      aria-orientation='horizontal'
      className={cn(
        'flex shrink-0 items-stretch border-b border-hairline bg-surface',
        fullWidth ? 'w-full' : 'w-fit max-w-full overflow-x-auto'
      )}
    >
      {items.map((item) => {
        const selected = item.value === value;
        return (
          <button
            key={item.value}
            ref={(node) => {
              if (node) {
                buttonRefs.current.set(item.value, node);
              } else {
                buttonRefs.current.delete(item.value);
              }
            }}
            id={`${baseId}-tab-${item.value}`}
            type='button'
            role='tab'
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            disabled={item.disabled}
            onClick={() => {
              if (!item.disabled && !selected) {
                onValueChange(item.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, item.value)}
            className={cn(
              'relative inline-flex cursor-pointer items-center justify-center gap-2 border-0 border-b-2 bg-transparent font-medium whitespace-nowrap select-none',
              'motion-safe:transition-[color,background-color,border-color] duration-150 ease-[var(--rb-ease)]',
              'focus-visible:outline-none focus-visible:shadow-focus-inset',
              'disabled:cursor-not-allowed disabled:opacity-45',
              fullWidth && 'min-w-0 flex-1',
              size === 'sm' ? 'px-3.5 py-2.5 text-xs' : 'px-4 py-3 text-sm',
              selected
                ? 'border-b-primary font-semibold text-primary'
                : 'border-b-transparent text-fg-muted hover:enabled:bg-surface-subtle hover:enabled:text-fg'
            )}
          >
            {item.icon && (
              <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
                {item.icon}
              </span>
            )}
            <span className='truncate'>{item.label}</span>
            {item.badge && <span className='inline-flex shrink-0 items-center'>{item.badge}</span>}
          </button>
        );
      })}
    </div>
  );
}
