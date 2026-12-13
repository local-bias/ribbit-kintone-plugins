import { ChevronDown } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { cn } from '../../lib/cn';

export interface CollapsibleCardProps {
  /** 制御モードでの開閉状態 */
  expanded?: boolean;
  /** 非制御モードでの初期開閉状態（既定: false） */
  defaultExpanded?: boolean;
  /** 開閉状態が変わったときのコールバック */
  onExpandedChange?: (expanded: boolean) => void;
  /** カード見出し */
  title: ReactNode;
  /** 見出し先頭に配置する番号バッジやアイコン等 */
  leading?: ReactNode;
  /** 見出し横に配置するステータスバッジ等 */
  badge?: ReactNode;
  /** 見出し下に表示する 1 行サマリー */
  summary?: ReactNode;
  /** ヘッダー右端に配置する操作ボタン群（並び替え・複製・削除など） */
  actions?: ReactNode;
  /** 折りたたみ状態に関わらずヘッダー直下に表示する通知領域（警告 Alert 等） */
  notice?: ReactNode;
  /** 展開時に表示する本体コンテンツ */
  children: ReactNode;
}

/**
 * 開閉可能なルールカード・設定項目カード。
 *
 * - 見出し全体のクリック／キーボード操作で開閉でき、右端の操作ボタン群とは干渉しない。
 * - `expanded` を渡すと制御コンポーネント、省略すると非制御コンポーネントとして動作する。
 */
export function CollapsibleCard({
  expanded: expandedProp,
  defaultExpanded = false,
  onExpandedChange,
  title,
  leading,
  badge,
  summary,
  actions,
  notice,
  children,
}: CollapsibleCardProps) {
  const triggerId = useId();
  const panelId = useId();
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(defaultExpanded);

  const isControlled = expandedProp !== undefined;
  const isExpanded = isControlled ? expandedProp : uncontrolledExpanded;

  const handleToggle = () => {
    const next = !isExpanded;
    if (!isControlled) {
      setUncontrolledExpanded(next);
    }
    onExpandedChange?.(next);
  };

  return (
    <div className='overflow-hidden rounded-surface border border-border bg-surface'>
      <div className='flex items-center gap-2 pr-2'>
        <button
          id={triggerId}
          type='button'
          aria-expanded={isExpanded}
          aria-controls={isExpanded ? panelId : undefined}
          onClick={handleToggle}
          className={cn(
            'flex min-w-0 flex-1 cursor-pointer items-center gap-3 border-0 bg-transparent px-3.5 py-3 text-left',
            'motion-safe:transition-colors duration-150 ease-[var(--rb-ease)]',
            'hover:bg-surface-subtle focus-visible:outline-none focus-visible:shadow-focus-inset'
          )}
        >
          <ChevronDown
            className={cn(
              'size-4 shrink-0 text-fg-muted motion-safe:transition-transform duration-150 ease-[var(--rb-ease)]',
              isExpanded && 'rotate-180'
            )}
            strokeWidth={1.75}
            aria-hidden='true'
          />
          {leading && <span className='inline-flex shrink-0 items-center'>{leading}</span>}
          <span className='min-w-0 flex-1'>
            <span className='flex flex-wrap items-center gap-2'>
              <span className='text-sm font-semibold text-fg leading-5'>{title}</span>
              {badge}
            </span>
            {summary && (
              <span className='mt-0.5 block truncate text-xs text-fg-muted leading-5'>
                {summary}
              </span>
            )}
          </span>
        </button>

        {actions && <div className='flex shrink-0 items-center gap-0.5'>{actions}</div>}
      </div>

      {notice && <div className='px-3.5 pb-3'>{notice}</div>}

      {isExpanded && (
        <section
          id={panelId}
          aria-labelledby={triggerId}
          className='border-t border-hairline p-4 sm:p-5'
        >
          {children}
        </section>
      )}
    </div>
  );
}
