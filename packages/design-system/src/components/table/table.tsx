import type {
  HTMLAttributes,
  TableHTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from 'react';
import { cn } from '../../lib/cn';

export interface TableContainerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'style'> {
  /** 縦横スクロール時の最大高さクラス（例: `max-h-120`）を指定可能 */
  maxHeightClassName?: string;
}

/**
 * スクロール対応・罫線付きのテーブル外枠コンテナ。
 */
export function TableContainer({
  className,
  maxHeightClassName,
  children,
  ...rest
}: TableContainerProps) {
  return (
    <div
      className={cn(
        'w-full overflow-auto rounded-surface border border-border bg-surface',
        maxHeightClassName,
        className
      )}
      {...rest}
    >
      {children}
    </div>
  );
}

export interface TableProps extends Omit<TableHTMLAttributes<HTMLTableElement>, 'style'> {
  stickyHeader?: boolean;
}

export function Table({ className, stickyHeader = false, children, ...rest }: TableProps) {
  return (
    <table
      data-sticky-header={stickyHeader ? 'true' : undefined}
      className={cn(
        'w-full border-separate border-spacing-0 text-left text-sm text-fg-body',
        className
      )}
      {...rest}
    >
      {children}
    </table>
  );
}

export function TableHead({
  className,
  children,
  ...rest
}: Omit<HTMLAttributes<HTMLTableSectionElement>, 'style'>) {
  return (
    <thead className={cn('bg-surface-subtle', className)} {...rest}>
      {children}
    </thead>
  );
}

export function TableBody({
  className,
  children,
  ...rest
}: Omit<HTMLAttributes<HTMLTableSectionElement>, 'style'>) {
  return (
    <tbody className={cn('bg-surface', className)} {...rest}>
      {children}
    </tbody>
  );
}

export function TableRow({
  className,
  children,
  ...rest
}: Omit<HTMLAttributes<HTMLTableRowElement>, 'style'>) {
  return (
    <tr className={cn('group transition-colors hover:bg-surface-subtle', className)} {...rest}>
      {children}
    </tr>
  );
}

export interface TableHeaderCellProps
  extends Omit<ThHTMLAttributes<HTMLTableCellElement>, 'style'> {
  stickyTop?: boolean;
  stickyStart?: boolean;
}

export function TableHeaderCell({
  className,
  stickyTop = false,
  stickyStart = false,
  scope = 'col',
  children,
  ...rest
}: TableHeaderCellProps) {
  return (
    <th
      scope={scope}
      className={cn(
        'border-b border-r border-hairline bg-surface-subtle px-3 py-2.5 text-xs font-semibold text-fg leading-4 last:border-r-0',
        stickyTop && 'sticky top-0 z-10',
        stickyStart && 'sticky left-0 z-10',
        stickyTop && stickyStart && 'z-20',
        className
      )}
      {...rest}
    >
      {children}
    </th>
  );
}

export interface TableCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, 'style'> {
  stickyStart?: boolean;
}

export function TableCell({ className, stickyStart = false, children, ...rest }: TableCellProps) {
  return (
    <td
      className={cn(
        'border-b border-r border-hairline bg-surface px-3 py-2 text-sm text-fg-body last:border-r-0 group-last:border-b-0 group-hover:bg-surface-subtle',
        stickyStart && 'sticky left-0 z-10',
        className
      )}
      {...rest}
    >
      {children}
    </td>
  );
}
