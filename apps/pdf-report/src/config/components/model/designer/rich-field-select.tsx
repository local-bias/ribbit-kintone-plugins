import { getKintoneFieldTypeIcon, getKintoneFieldTypeLabel } from '@repo/design-system';
import { AlertTriangle, Check, ChevronDown, Search, X } from 'lucide-react';
import { type FC, useEffect, useMemo, useRef, useState } from 'react';

export type RichFieldOption = {
  code: string;
  label: string;
  type: string;
};

type RichFieldSelectProps = {
  options: readonly RichFieldOption[];
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  clearable?: boolean;
};

/**
 * デザイナーモーダル（ライトDOM）内で使用する、2段表示（コード＋型／ラベル）＆検索フィルタ付きの
 * リッチフィールドドロップダウン。kintone標準CSSやAnt Designの影響を受けない独立スタイルで描画する。
 */
export const RichFieldSelect: FC<RichFieldSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'フィールド名・コードで検索...',
  clearable = true,
}) => {
  const [open, setOpen] = useState(false);
  const [openAbove, setOpenAbove] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.code === value) ?? null,
    [options, value]
  );
  const isMissingSelection = Boolean(value) && !selected;

  const toggleOpen = () => {
    setOpen((prev) => {
      const next = !prev;
      if (next && rootRef.current) {
        const rect = rootRef.current.getBoundingClientRect();
        const spaceBelow = window.innerHeight - rect.bottom;
        setOpenAbove(spaceBelow < 270 && rect.top > spaceBelow);
      }
      return next;
    });
    setQuery('');
  };

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options;
    const tokens = normalized.split(/\s+/);
    return options.filter((opt) => {
      const hay =
        `${opt.label} ${opt.code} ${opt.type} ${getKintoneFieldTypeLabel(opt.type)}`.toLowerCase();
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    searchInputRef.current?.focus();
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} style={{ position: 'relative', width: '100%' }}>
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          border: open ? '1.5px solid #2563eb' : '1px solid #d1d5db',
          borderRadius: 6,
          backgroundColor: '#fff',
          color: '#111827',
          boxSizing: 'border-box',
          minHeight: 34,
        }}
      >
        <button
          type='button'
          aria-expanded={open}
          onClick={toggleOpen}
          style={{
            flex: 1,
            minWidth: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '5px 8px',
            border: 'none',
            backgroundColor: 'transparent',
            color: 'inherit',
            textAlign: 'left',
            cursor: 'pointer',
          }}
        >
          {selected ? (
            <>
              <span style={{ color: '#6b7280', display: 'inline-flex', flexShrink: 0 }}>
                {getKintoneFieldTypeIcon(selected.type, 15)}
              </span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    display: 'block',
                    fontSize: 10,
                    fontFamily: 'ui-monospace, monospace',
                    color: '#6b7280',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {selected.code} · {getKintoneFieldTypeLabel(selected.type)}
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 500,
                    color: '#111827',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {selected.label}
                </span>
              </span>
            </>
          ) : isMissingSelection ? (
            <>
              <span style={{ color: '#b45309', display: 'inline-flex', flexShrink: 0 }}>
                <AlertTriangle size={14} />
              </span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span
                  style={{
                    display: 'block',
                    fontSize: 10,
                    color: '#b45309',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  存在しないフィールド
                </span>
                <span
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontFamily: 'ui-monospace, monospace',
                    color: '#92400e',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {value}
                </span>
              </span>
            </>
          ) : (
            <span style={{ fontSize: 12, color: '#9ca3af' }}>{placeholder}</span>
          )}
        </button>

        {clearable && Boolean(value) && (
          <button
            type='button'
            aria-label='選択をクリア'
            onClick={() => onChange('')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 4,
              border: 'none',
              borderRadius: 4,
              backgroundColor: 'transparent',
              color: '#9ca3af',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <X size={13} />
          </button>
        )}

        <button
          type='button'
          aria-label='選択肢を開く'
          onClick={toggleOpen}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px 6px 4px 2px',
            border: 'none',
            backgroundColor: 'transparent',
            color: '#6b7280',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <ChevronDown
            size={14}
            style={{
              transform: open ? 'rotate(180deg)' : 'none',
              transition: 'transform 120ms ease',
            }}
          />
        </button>
      </div>

      {open && (
        <div
          role='listbox'
          style={{
            position: 'absolute',
            ...(openAbove ? { bottom: 'calc(100% + 4px)' } : { top: 'calc(100% + 4px)' }),
            left: 0,
            right: 0,
            zIndex: 10020,
            backgroundColor: '#fff',
            border: '1px solid #d1d5db',
            borderRadius: 8,
            boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.16)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 8px',
              borderBottom: '1px solid #e5e7eb',
              backgroundColor: '#f9fafb',
            }}
          >
            <Search size={13} style={{ color: '#9ca3af', flexShrink: 0 }} />
            <input
              ref={searchInputRef}
              type='text'
              value={query}
              placeholder='フィールド名・コードで絞り込み...'
              onChange={(e) => setQuery(e.target.value)}
              style={{
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                fontSize: 12,
                width: '100%',
                color: '#111827',
              }}
            />
          </div>

          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <div style={{ padding: 12, fontSize: 12, color: '#6b7280', textAlign: 'center' }}>
                一致するフィールドがありません
              </div>
            ) : (
              filtered.map((opt) => {
                const active = opt.code === value;
                return (
                  <button
                    key={opt.code}
                    type='button'
                    onClick={() => {
                      onChange(opt.code);
                      setOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '7px 10px',
                      border: 'none',
                      borderRight: active ? '2px solid #2563eb' : '2px solid transparent',
                      backgroundColor: active ? '#eff6ff' : '#fff',
                      color: active ? '#1d4ed8' : '#111827',
                      textAlign: 'left',
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <span
                        style={{
                          color: active ? '#2563eb' : '#6b7280',
                          display: 'inline-flex',
                          flexShrink: 0,
                        }}
                      >
                        {getKintoneFieldTypeIcon(opt.type, 15)}
                      </span>
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            display: 'block',
                            fontSize: 10,
                            fontFamily: 'ui-monospace, monospace',
                            color: active ? '#2563eb' : '#6b7280',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          コード: {opt.code} · {getKintoneFieldTypeLabel(opt.type)}
                        </span>
                        <span
                          style={{
                            display: 'block',
                            fontSize: 12,
                            fontWeight: active ? 600 : 400,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {opt.label}
                        </span>
                      </span>
                    </span>
                    {active && <Check size={14} style={{ color: '#2563eb', flexShrink: 0 }} />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
