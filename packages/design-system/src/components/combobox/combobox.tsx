import { isEventInside } from '@repo/shadow-dom/runtime';
import { Check, ChevronDown, Loader2, X } from 'lucide-react';
import {
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { cn } from '../../lib/cn';
import { FIELD_WIDTH_CLASS } from '../text-field/text-field';
import {
  buildComboboxSections,
  type ComboboxBaseProps,
  type ComboboxLabels,
  type ComboboxOption,
  type ComboboxProps,
  DEFAULT_COMBOBOX_LABELS,
  defaultFilterOption,
  findNextEnabledIndex,
  type MultiComboboxProps,
} from './combobox-core';

const POPUP_MAX_HEIGHT = 320;
const VIEWPORT_MARGIN = 12;
const POPUP_GAP = 6;

const supportsNativePopover = (): boolean =>
  typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';

function positionPopup(anchor: HTMLElement, popup: HTMLDivElement): boolean {
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;

  // アンカーが画面外へ大きくスクロールされた場合は閉じる判定に使う
  if (rect.width > 0 && (rect.bottom < 0 || rect.top > viewportHeight)) {
    return false;
  }

  const width = Math.max(rect.width, 220);
  const clampedWidth = Math.min(width, Math.max(220, viewportWidth - VIEWPORT_MARGIN * 2));
  const left = Math.min(
    Math.max(VIEWPORT_MARGIN, rect.left),
    Math.max(VIEWPORT_MARGIN, viewportWidth - clampedWidth - VIEWPORT_MARGIN)
  );

  const spaceBelow = viewportHeight - rect.bottom - POPUP_GAP - VIEWPORT_MARGIN;
  const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_MARGIN;
  const openAbove = spaceBelow < 180 && spaceAbove > spaceBelow;
  const availableHeight = Math.max(
    120,
    Math.min(POPUP_MAX_HEIGHT, openAbove ? spaceAbove : spaceBelow)
  );

  popup.style.width = `${clampedWidth}px`;
  popup.style.left = `${left}px`;
  popup.style.maxHeight = `${availableHeight}px`;

  if (openAbove) {
    // bottom アンカーにすることで、検索絞り込みやロード完了で高さが変化してもアンカーへ密着し続ける
    popup.style.top = 'auto';
    popup.style.bottom = `${Math.max(VIEWPORT_MARGIN, viewportHeight - rect.top + POPUP_GAP)}px`;
  } else {
    popup.style.bottom = 'auto';
    popup.style.top = `${Math.min(
      rect.bottom + POPUP_GAP,
      Math.max(VIEWPORT_MARGIN, viewportHeight - availableHeight - VIEWPORT_MARGIN)
    )}px`;
  }

  return true;
}

interface InternalComboboxProps extends ComboboxBaseProps {
  multiple: boolean;
  selectedValues: readonly string[];
  selectedChips: readonly ComboboxOption[];
  displayValue: string;
  isEditing: boolean;
  query: string;
  open: boolean;
  freeSolo: boolean;
  onOpenChange: (nextOpen: boolean) => void;
  onQueryChange: (nextQuery: string) => void;
  onSelectOption: (option: ComboboxOption) => void;
  onCommitFreeSolo?: (text: string) => void;
  onRemoveChip?: (value: string) => void;
  onClear: () => void;
  onBlurInput: () => void;
}

function ComboboxShell({
  id: idProp,
  label,
  options,
  placeholder,
  helperText,
  error,
  width = 'full',
  size = 'md',
  disabled = false,
  loading = false,
  clearable = true,
  maxVisibleOptions = 200,
  filterOption = defaultFilterOption,
  labels: labelsProp,
  shrinkLabel,
  name,
  required,
  multiple,
  selectedValues,
  selectedChips,
  displayValue,
  isEditing,
  query,
  open,
  freeSolo,
  onOpenChange,
  onQueryChange,
  onSelectOption,
  onCommitFreeSolo,
  onRemoveChip,
  onClear,
  onBlurInput,
}: InternalComboboxProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;
  const listboxId = `${id}-listbox`;
  const messageId = `${id}-message`;
  const labels: ComboboxLabels = { ...DEFAULT_COMBOBOX_LABELS, ...labelsProp };

  const rootRef = useRef<HTMLDivElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const isComposingRef = useRef(false);

  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const hasPopup = !(freeSolo && options.length === 0 && !loading);
  const isOpen = open && !disabled && hasPopup;
  const selectedSet = useMemo(() => new Set(selectedValues), [selectedValues]);

  // 単一選択で「開いた直後（まだ文字編集していない状態）」は全候補を表示する
  const effectiveQuery = multiple || isEditing ? query : '';

  const filteredAll = useMemo(
    () => options.filter((opt) => filterOption(opt, effectiveQuery)),
    [options, filterOption, effectiveQuery]
  );

  const truncated = filteredAll.length > maxVisibleOptions;
  const visibleSlice = useMemo(
    () => (truncated ? filteredAll.slice(0, maxVisibleOptions) : filteredAll),
    [filteredAll, truncated, maxVisibleOptions]
  );

  const { sections, flatOptions } = useMemo(
    () => buildComboboxSections(visibleSlice),
    [visibleSlice]
  );

  // ハイライト位置が範囲外または disabled 項目を指している場合は安全に補正する
  const safeHighlightedIndex = useMemo(() => {
    if (highlightedIndex < 0 || highlightedIndex >= flatOptions.length) {
      return -1;
    }
    if (!flatOptions[highlightedIndex]?.disabled) {
      return highlightedIndex;
    }
    return findNextEnabledIndex(flatOptions, highlightedIndex, 1);
  }, [flatOptions, highlightedIndex]);

  const activeOptionId =
    isOpen && safeHighlightedIndex >= 0 ? `${id}-option-${safeHighlightedIndex}` : undefined;

  const hasError = Boolean(error);
  const hasValue = selectedValues.length > 0;
  const inputValue = multiple ? query : isEditing ? query : displayValue;
  const shouldShrink = Boolean(
    shrinkLabel || (open && !disabled) || hasValue || inputValue.length > 0
  );

  const scrollOptionIntoView = useCallback((index: number) => {
    const popup = popupRef.current;
    if (!popup || index < 0) return;
    const optionEl = popup.querySelector<HTMLElement>(`[data-option-index="${index}"]`);
    if (optionEl && typeof optionEl.scrollIntoView === 'function') {
      optionEl.scrollIntoView({ block: 'nearest' });
    }
  }, []);

  const attachPopupRef = useCallback(
    (el: HTMLDivElement | null) => {
      popupRef.current = el;
      if (!el) {
        return;
      }

      const nativePopover = supportsNativePopover();
      if (nativePopover && typeof el.showPopover === 'function') {
        try {
          el.showPopover();
        } catch {
          // 既に表示中の場合は無視
        }
      }

      const syncPosition = () => {
        const anchor = controlRef.current;
        if (!anchor) return;
        const visible = positionPopup(anchor, el);
        if (!visible) {
          onOpenChange(false);
        }
      };

      syncPosition();

      const onOutsidePointerDown = (event: PointerEvent) => {
        if (isEventInside(event, rootRef.current) || isEventInside(event, el)) {
          return;
        }
        onOpenChange(false);
      };

      const onScroll = (event: Event) => {
        // ポップアップ自身のスクロールは無視する
        if (event.target === el || (event.target instanceof Node && el.contains(event.target))) {
          return;
        }
        syncPosition();
      };

      // Shadow Root 内のスクロールコンテナ（Dialog.Body 等）の scroll は window へ伝播しないため ShadowRoot でも監視する
      const rootNode = el.getRootNode();
      const shadowRoot = rootNode instanceof ShadowRoot ? rootNode : null;

      document.addEventListener('pointerdown', onOutsidePointerDown, true);
      window.addEventListener('resize', syncPosition);
      window.addEventListener('scroll', onScroll, true);
      shadowRoot?.addEventListener('scroll', onScroll, true);

      // MultiCombobox のチップ折り返し等によるアンカーの高さ・幅変化にも即座に追従する
      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== 'undefined' && controlRef.current) {
        resizeObserver = new ResizeObserver(() => {
          syncPosition();
        });
        resizeObserver.observe(controlRef.current);
      }

      return () => {
        document.removeEventListener('pointerdown', onOutsidePointerDown, true);
        window.removeEventListener('resize', syncPosition);
        window.removeEventListener('scroll', onScroll, true);
        shadowRoot?.removeEventListener('scroll', onScroll, true);
        resizeObserver?.disconnect();
        if (nativePopover && typeof el.hidePopover === 'function') {
          try {
            el.hidePopover();
          } catch {
            // 既に閉じている場合は無視
          }
        }
        popupRef.current = null;
      };
    },
    [onOpenChange]
  );

  const handleOpen = () => {
    if (disabled) return;
    if (!open) {
      setHighlightedIndex(-1);
      onOpenChange(true);
    }
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const next = event.target.value;
    onQueryChange(next);
    // freeSolo 時は任意文字列の Enter 確定を阻害しないよう自動ハイライトを行わない
    setHighlightedIndex(!freeSolo && next.length > 0 ? 0 : -1);
    if (!open) {
      onOpenChange(true);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;

    // 日本語 IME 変換中のキー操作（変換確定 Enter / 候補移動矢印 / Esc）を誤処理しない
    if (isComposingRef.current || event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        onOpenChange(true);
        const first = findNextEnabledIndex(flatOptions, -1, 1);
        setHighlightedIndex(first);
        return;
      }
      const next = findNextEnabledIndex(flatOptions, safeHighlightedIndex, 1);
      setHighlightedIndex(next);
      scrollOptionIntoView(next);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        onOpenChange(true);
        const last = findNextEnabledIndex(flatOptions, -1, -1);
        setHighlightedIndex(last);
        return;
      }
      const prev = findNextEnabledIndex(flatOptions, safeHighlightedIndex, -1);
      setHighlightedIndex(prev);
      scrollOptionIntoView(prev);
      return;
    }

    if (event.key === 'Enter') {
      if (isOpen && safeHighlightedIndex >= 0) {
        const option = flatOptions[safeHighlightedIndex];
        if (option && !option.disabled) {
          event.preventDefault();
          onSelectOption(option);
          return;
        }
      }
      if (freeSolo && onCommitFreeSolo) {
        const trimmed = inputValue.trim();
        if (trimmed.length > 0) {
          event.preventDefault();
          onCommitFreeSolo(trimmed);
          return;
        }
      }
      return;
    }

    if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        // Dialog 内で Combobox を開いているとき、Esc で親 Dialog まで閉じてしまわないよう止める
        event.stopPropagation();
        onOpenChange(false);
        setHighlightedIndex(-1);
      }
      return;
    }

    if (event.key === 'Backspace' && multiple && query.length === 0 && selectedChips.length > 0) {
      const lastChip = selectedChips[selectedChips.length - 1];
      if (lastChip && onRemoveChip) {
        onRemoveChip(lastChip.value);
      }
      return;
    }

    if (event.key === 'Tab' && isOpen) {
      onOpenChange(false);
    }
  };

  const handleInputBlur = (event: FocusEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const nextFocused = event.relatedTarget as Node | null;
    if (
      nextFocused &&
      (rootRef.current?.contains(nextFocused) || popupRef.current?.contains(nextFocused))
    ) {
      return;
    }
    onBlurInput();
    setHighlightedIndex(-1);
  };

  const handleControlMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    // input 以外の余白クリックでもフォーカスを input へ移す
    if (event.target !== inputRef.current) {
      event.preventDefault();
      inputRef.current?.focus();
    }
    handleOpen();
  };

  const handleToggleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled) return;
    inputRef.current?.focus();
    if (isOpen) {
      onOpenChange(false);
    } else {
      setHighlightedIndex(-1);
      onOpenChange(true);
    }
  };

  const handleClearClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (disabled) return;
    onClear();
    setHighlightedIndex(-1);
    inputRef.current?.focus();
  };

  const showClearButton = clearable && !disabled && (hasValue || (isEditing && query.length > 0));
  const nativePopover = supportsNativePopover();

  return (
    <div ref={rootRef} className={cn('flex flex-col gap-1.5', FIELD_WIDTH_CLASS[width])}>
      <div
        ref={controlRef}
        className='rb-outlined'
        data-size={size === 'sm' ? 'sm' : undefined}
        data-has-end-adornment='true'
        data-invalid={hasError ? 'true' : undefined}
        data-shrink={shouldShrink ? 'true' : undefined}
        data-disabled={disabled ? 'true' : undefined}
      >
        {/* biome-ignore lint/a11y/noStaticElementInteractions: 余白クリックで内包 combobox input へフォーカスを委譲する */}
        <div
          className={cn('rb-combobox-control', multiple && 'rb-combobox-control--multi')}
          onMouseDown={handleControlMouseDown}
        >
          <div className='flex min-w-0 flex-1 flex-wrap items-center gap-1.5'>
            {multiple &&
              selectedChips.map((chip) => (
                <span
                  key={chip.value}
                  className='inline-flex max-w-full items-center gap-1 rounded-control border border-primary-border bg-primary-wash py-0.5 pr-1 pl-2 text-xs font-medium leading-[1.4] text-primary'
                >
                  {chip.icon && (
                    <span className='inline-flex shrink-0 items-center' aria-hidden='true'>
                      {chip.icon}
                    </span>
                  )}
                  <span className='truncate'>{chip.label}</span>
                  {!disabled && onRemoveChip && (
                    <button
                      type='button'
                      tabIndex={-1}
                      aria-label={labels.removeItem(chip.label)}
                      onMouseDown={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        onRemoveChip(chip.value);
                      }}
                      className='inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-primary/80 transition-colors hover:bg-primary-wash-active hover:text-primary'
                    >
                      <X className='h-3 w-3' strokeWidth={2} />
                    </button>
                  )}
                </span>
              ))}

            <input
              ref={inputRef}
              id={id}
              name={name}
              type='text'
              role='combobox'
              autoComplete='off'
              disabled={disabled}
              required={required && !hasValue}
              value={inputValue}
              placeholder={shouldShrink ? (placeholder ?? '') : ''}
              aria-autocomplete='list'
              aria-expanded={isOpen}
              aria-controls={isOpen && flatOptions.length > 0 ? listboxId : undefined}
              aria-activedescendant={activeOptionId}
              aria-invalid={hasError || undefined}
              aria-describedby={error || helperText ? messageId : undefined}
              onFocus={handleOpen}
              onBlur={handleInputBlur}
              onChange={handleInputChange}
              onKeyDown={handleInputKeyDown}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={() => {
                isComposingRef.current = false;
              }}
              className='rb-combobox-input'
            />
          </div>

          <div className='ml-1 inline-flex shrink-0 items-center gap-0.5'>
            {loading && (
              <output
                className='inline-flex h-7 w-7 items-center justify-center text-fg-muted'
                aria-label={labels.loading}
              >
                <Loader2 className='h-4 w-4 animate-spin' strokeWidth={1.75} aria-hidden='true' />
              </output>
            )}
            {showClearButton && (
              <button
                type='button'
                tabIndex={-1}
                aria-label={labels.clear}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={handleClearClick}
                className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg'
              >
                <X className='h-3.5 w-3.5' strokeWidth={1.9} />
              </button>
            )}
            {hasPopup && (
              <button
                type='button'
                tabIndex={-1}
                disabled={disabled}
                aria-label={labels.toggle}
                onMouseDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                onClick={handleToggleClick}
                className='inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-control border-0 bg-transparent p-0 text-fg-muted transition-colors hover:bg-surface-hover hover:text-fg disabled:cursor-not-allowed disabled:opacity-45'
              >
                <ChevronDown
                  className={cn(
                    'h-4 w-4 transition-transform duration-150 ease-[var(--rb-ease)]',
                    isOpen && 'rotate-180'
                  )}
                  strokeWidth={1.75}
                />
              </button>
            )}
          </div>
        </div>

        <label htmlFor={id} className='rb-outlined-label'>
          {label}
        </label>
      </div>

      {isOpen && (
        // biome-ignore lint/a11y/noStaticElementInteractions: ポップアップ内のスクロールバー・見出し押下で input フォーカスが外れるのを防ぐ
        <div
          ref={attachPopupRef}
          popover={nativePopover ? 'manual' : undefined}
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          className='rb-combobox-popup'
        >
          {loading && flatOptions.length === 0 ? (
            <div className='flex items-center justify-center gap-2 px-4 py-6 text-sm text-fg-muted'>
              <Loader2 className='h-4 w-4 animate-spin' strokeWidth={1.75} aria-hidden='true' />
              <span>{labels.loading}</span>
            </div>
          ) : flatOptions.length === 0 ? (
            <div className='px-4 py-5 text-center text-sm text-fg-muted'>{labels.noOptions}</div>
          ) : (
            <div
              id={listboxId}
              role='listbox'
              aria-label={label}
              aria-multiselectable={multiple || undefined}
            >
              {sections.map((section, sectionIndex) => {
                const items = section.items.map(({ option, flatIndex }) => {
                  const isSelected = selectedSet.has(option.value);
                  const isHighlighted = flatIndex === safeHighlightedIndex;

                  return (
                    // biome-ignore lint/a11y/useKeyWithClickEvents: WAI-ARIA Combobox パターンに従いキーボード操作は input[role=combobox] が処理する
                    <div
                      key={option.value}
                      id={`${id}-option-${flatIndex}`}
                      role='option'
                      tabIndex={-1}
                      data-option-index={flatIndex}
                      aria-selected={isSelected}
                      aria-disabled={option.disabled || undefined}
                      onMouseEnter={() => {
                        if (!option.disabled) {
                          setHighlightedIndex(flatIndex);
                        }
                      }}
                      onClick={() => {
                        if (!disabled && !option.disabled) {
                          onSelectOption(option);
                        }
                      }}
                      className={cn(
                        'flex cursor-pointer items-center justify-between gap-2.5 border-0 border-r-2 px-3.5 py-2.5 text-left transition-[background-color,color,border-color] duration-100 ease-[var(--rb-ease)]',
                        option.disabled
                          ? 'cursor-not-allowed border-r-transparent text-fg-subtle opacity-50'
                          : isHighlighted
                            ? 'border-r-primary bg-primary-wash text-primary'
                            : isSelected
                              ? 'border-r-primary bg-primary-wash/55 text-primary'
                              : 'border-r-transparent text-fg-body hover:bg-surface-subtle'
                      )}
                    >
                      <span className='flex min-w-0 flex-1 items-center gap-2.5'>
                        {option.icon && (
                          <span
                            className='inline-flex shrink-0 items-center text-fg-muted'
                            aria-hidden='true'
                          >
                            {option.icon}
                          </span>
                        )}
                        <span className='min-w-0 flex-1'>
                          {option.meta && (
                            <span
                              className={cn(
                                'block truncate font-mono text-2xs leading-[1.35]',
                                isSelected || isHighlighted ? 'text-primary/80' : 'text-fg-subtle'
                              )}
                            >
                              {option.meta}
                            </span>
                          )}
                          <span
                            className={cn(
                              'block truncate text-sm leading-[1.4]',
                              isSelected ? 'font-medium text-primary' : 'text-fg'
                            )}
                          >
                            {option.label}
                          </span>
                        </span>
                      </span>
                      {isSelected && (
                        <Check
                          className='h-4 w-4 shrink-0 text-primary'
                          strokeWidth={2}
                          aria-hidden='true'
                        />
                      )}
                    </div>
                  );
                });

                if (section.group === null) {
                  return (
                    <div key='__default__' role='none'>
                      {items}
                    </div>
                  );
                }

                const groupLabelId = `${id}-group-${sectionIndex}`;
                return (
                  // biome-ignore lint/a11y/useSemanticElements: WAI-ARIA Listbox 仕様のグループ見出し表現（form 内の fieldset ではない）
                  <div key={`group:${section.group}`} role='group' aria-labelledby={groupLabelId}>
                    <div
                      id={groupLabelId}
                      role='presentation'
                      className='sticky top-0 z-10 border-y border-hairline bg-surface-subtle px-3.5 py-1.5 text-2xs font-semibold tracking-[0.02em] text-fg-muted'
                    >
                      {section.group}
                    </div>
                    {items}
                  </div>
                );
              })}
            </div>
          )}

          {truncated && (
            <div className='border-t border-hairline bg-surface-subtle px-3.5 py-2 text-2xs text-fg-muted'>
              {labels.moreItemsNotice(visibleSlice.length, filteredAll.length)}
            </div>
          )}
        </div>
      )}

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

/**
 * 検索・2段表示（メタ情報＋名称）・グループ見出し・自由入力に対応した単一選択コンボボックス。
 *
 * - MUI Outlined 風のフローティングラベルと Top Layer `popover` を採用し、
 *   Shadow Root 内や `<dialog>` 内部でも見切れ・z-index 競合なく前面表示される。
 * - アプリ選択・フィールド選択・ビュー選択・ステータス選択・AI モデル選択等の共通基盤。
 */
export function Combobox({ value, onChange, freeSolo = false, options, ...rest }: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [query, setQuery] = useState('');

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value]
  );

  const displayValue = selectedOption ? selectedOption.label : value;

  const commitFreeSoloDraft = useCallback(
    (rawText: string) => {
      const trimmed = rawText.trim();
      const matched = options.find((opt) => opt.value === trimmed || opt.label === trimmed);
      onChange(matched ? matched.value : trimmed, matched ?? null);
    },
    [onChange, options]
  );

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && freeSolo && isEditing) {
        commitFreeSoloDraft(query);
      }
      setOpen(nextOpen);
      if (!nextOpen) {
        setIsEditing(false);
        setQuery('');
      }
    },
    [commitFreeSoloDraft, freeSolo, isEditing, query]
  );

  const handleQueryChange = useCallback(
    (nextQuery: string) => {
      setIsEditing(true);
      setQuery(nextQuery);
      if (freeSolo) {
        // 入力中は value 完全一致のみ option を紐付け、value と option.value の不整合を防ぐ
        const matched = options.find((opt) => opt.value === nextQuery);
        onChange(nextQuery, matched ?? null);
      }
    },
    [freeSolo, onChange, options]
  );

  const handleSelectOption = useCallback(
    (option: ComboboxOption) => {
      onChange(option.value, option);
      setOpen(false);
      setIsEditing(false);
      setQuery('');
    },
    [onChange]
  );

  const handleCommitFreeSolo = useCallback(
    (text: string) => {
      commitFreeSoloDraft(text);
      setOpen(false);
      setIsEditing(false);
      setQuery('');
    },
    [commitFreeSoloDraft]
  );

  const handleClear = useCallback(() => {
    onChange('', null);
    setIsEditing(false);
    setQuery('');
  }, [onChange]);

  const handleBlurInput = useCallback(() => {
    if (freeSolo && isEditing) {
      commitFreeSoloDraft(query);
    }
    setOpen(false);
    setIsEditing(false);
    setQuery('');
  }, [commitFreeSoloDraft, freeSolo, isEditing, query]);

  return (
    <ComboboxShell
      {...rest}
      options={options}
      multiple={false}
      selectedValues={value ? [value] : []}
      selectedChips={[]}
      displayValue={displayValue}
      isEditing={isEditing}
      query={query}
      open={open}
      freeSolo={freeSolo}
      onOpenChange={handleOpenChange}
      onQueryChange={handleQueryChange}
      onSelectOption={handleSelectOption}
      onCommitFreeSolo={handleCommitFreeSolo}
      onClear={handleClear}
      onBlurInput={handleBlurInput}
    />
  );
}

/**
 * 検索・チップ表示・連続選択・2段表示・グループ見出しに対応した複数選択コンボボックス。
 *
 * - ユーザー選択・組織選択・複数アプリ選択・複数フィールド選択等の共通基盤。
 */
export function MultiCombobox({
  values,
  onChange,
  disableCloseOnSelect = true,
  freeSolo = false,
  options,
  ...rest
}: MultiComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const optionMap = useMemo(() => {
    const map = new Map<string, ComboboxOption>();
    for (const opt of options) {
      map.set(opt.value, opt);
    }
    return map;
  }, [options]);

  const selectedChips = useMemo<ComboboxOption[]>(
    () => values.map((v) => optionMap.get(v) ?? { value: v, label: v }),
    [optionMap, values]
  );

  const emitValues = useCallback(
    (nextValues: string[]) => {
      const nextOptions = nextValues
        .map((v) => optionMap.get(v))
        .filter((opt): opt is ComboboxOption => opt !== undefined);
      onChange(nextValues, nextOptions);
    },
    [onChange, optionMap]
  );

  const handleOpenChange = useCallback((nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery('');
    }
  }, []);

  const handleSelectOption = useCallback(
    (option: ComboboxOption) => {
      const exists = values.includes(option.value);
      const nextValues = exists
        ? values.filter((v) => v !== option.value)
        : [...values, option.value];
      emitValues(nextValues);
      setQuery('');
      if (!disableCloseOnSelect) {
        setOpen(false);
      }
    },
    [disableCloseOnSelect, emitValues, values]
  );

  const handleCommitFreeSolo = useCallback(
    (text: string) => {
      if (!values.includes(text)) {
        emitValues([...values, text]);
      }
      setQuery('');
      if (!disableCloseOnSelect) {
        setOpen(false);
      }
    },
    [disableCloseOnSelect, emitValues, values]
  );

  const handleRemoveChip = useCallback(
    (targetValue: string) => {
      emitValues(values.filter((v) => v !== targetValue));
    },
    [emitValues, values]
  );

  const handleClear = useCallback(() => {
    emitValues([]);
    setQuery('');
  }, [emitValues]);

  const handleBlurInput = useCallback(() => {
    if (freeSolo) {
      const trimmed = query.trim();
      if (trimmed.length > 0 && !values.includes(trimmed)) {
        emitValues([...values, trimmed]);
      }
    }
    setOpen(false);
    setQuery('');
  }, [emitValues, freeSolo, query, values]);

  return (
    <ComboboxShell
      {...rest}
      options={options}
      multiple
      selectedValues={values}
      selectedChips={selectedChips}
      displayValue=''
      isEditing={query.length > 0}
      query={query}
      open={open}
      freeSolo={freeSolo}
      onOpenChange={handleOpenChange}
      onQueryChange={setQuery}
      onSelectOption={handleSelectOption}
      onCommitFreeSolo={handleCommitFreeSolo}
      onRemoveChip={handleRemoveChip}
      onClear={handleClear}
      onBlurInput={handleBlurInput}
    />
  );
}
