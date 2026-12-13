import { PackageOpen } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface EmptyStateProps {
  /** メインメッセージ */
  title: ReactNode;
  /** 補足説明 */
  description?: ReactNode;
  /** カスタムアイコン（省略時は PackageOpen） */
  icon?: ReactNode;
  /** 再取得・フィルタ解除・新規作成などのアクション */
  action?: ReactNode;
  size?: 'sm' | 'md';
}

/**
 * データが 0 件のときや検索結果が空のときに表示する共通エンプティステート。
 */
export function EmptyState({ title, description, icon, action, size = 'md' }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        size === 'sm' ? 'gap-2.5 px-4 py-10' : 'gap-3.5 px-6 py-16'
      )}
    >
      <div
        aria-hidden='true'
        className={cn(
          'inline-flex items-center justify-center rounded-pill border border-hairline bg-surface-subtle text-fg-subtle',
          size === 'sm' ? 'size-11' : 'size-14'
        )}
      >
        {icon ?? <PackageOpen className={size === 'sm' ? 'size-5' : 'size-6'} strokeWidth={1.5} />}
      </div>
      <div className='flex max-w-md flex-col gap-1'>
        <p className='m-0 text-md font-semibold text-fg leading-[1.45]'>{title}</p>
        {description && <p className='m-0 text-sm leading-[1.6] text-fg-muted'>{description}</p>}
      </div>
      {action && <div className='mt-1'>{action}</div>}
    </div>
  );
}
