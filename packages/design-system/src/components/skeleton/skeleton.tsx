import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

const SKELETON_WIDTH = {
  sm: 'w-[180px]',
  md: 'w-[260px]',
  lg: 'w-[360px] max-w-full',
  full: 'w-full',
} as const;

const SKELETON_HEIGHT = {
  sm: 'h-[20px]',
  md: 'h-[36px]',
  input: 'h-[var(--rb-input-h)]',
  lg: 'h-[80px]',
} as const;

export interface SkeletonProps {
  width?: keyof typeof SKELETON_WIDTH;
  height?: keyof typeof SKELETON_HEIGHT;
}

/**
 * 読み込み中のプレースホルダ（入力欄の高さ 52px 等とも一致させられる）。
 */
export function Skeleton({ width = 'full', height = 'input' }: SkeletonProps) {
  return (
    <div
      aria-hidden='true'
      className={cn(
        'animate-pulse rounded-control bg-surface-hover',
        SKELETON_WIDTH[width],
        SKELETON_HEIGHT[height]
      )}
    />
  );
}

export interface LoaderProps {
  label?: string;
}

/**
 * Suspense fallback や探索中画面で使う共通ローダー。
 */
export function Loader({ label }: LoaderProps) {
  return (
    <div
      role='status'
      className='flex flex-col items-center justify-center gap-3 py-12 text-center'
    >
      <Loader2
        className='h-8 w-8 animate-spin text-primary'
        strokeWidth={1.75}
        aria-hidden='true'
      />
      {label && <p className='m-0 text-[13.5px] font-medium text-fg-muted'>{label}</p>}
    </div>
  );
}
