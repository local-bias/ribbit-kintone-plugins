import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SpaceSize = 'none' | 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const STACK_GAP: Record<SpaceSize, string> = {
  none: 'gap-0',
  xs: 'gap-2',
  sm: 'gap-3',
  md: 'gap-4',
  lg: 'gap-6',
  xl: 'gap-8',
};

export interface StackProps {
  gap?: SpaceSize;
  children: ReactNode;
}

/**
 * 縦方向の要素配置。余白をトークン化された型付き `gap` で統一する。
 */
export function Stack({ gap = 'md', children }: StackProps) {
  return <div className={cn('flex flex-col', STACK_GAP[gap])}>{children}</div>;
}

const INLINE_ALIGN = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  baseline: 'items-baseline',
} as const;

const INLINE_JUSTIFY = {
  start: 'justify-start',
  between: 'justify-between',
  end: 'justify-end',
} as const;

export interface InlineProps {
  gap?: SpaceSize;
  align?: keyof typeof INLINE_ALIGN;
  justify?: keyof typeof INLINE_JUSTIFY;
  wrap?: boolean;
  children: ReactNode;
}

/**
 * 横方向の要素配置。多言語テキストの溢れを防ぐため既定で `wrap={true}`。
 */
export function Inline({
  gap = 'sm',
  align = 'center',
  justify = 'start',
  wrap = true,
  children,
}: InlineProps) {
  return (
    <div
      className={cn(
        'flex',
        wrap && 'flex-wrap',
        STACK_GAP[gap],
        INLINE_ALIGN[align],
        INLINE_JUSTIFY[justify]
      )}
    >
      {children}
    </div>
  );
}

const CARD_PADDING = {
  none: 'p-0',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-[var(--rb-space-card)]',
} as const;

export interface CardProps {
  elevation?: 0 | 1 | 2;
  padding?: keyof typeof CARD_PADDING;
  subtle?: boolean;
  children: ReactNode;
}

/**
 * 直角サーフェス（`radius: 0px`）＋極薄ヘアライン＋上品な影の共通コンテナ。
 */
export function Card({ elevation = 2, padding = 'lg', subtle = false, children }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-surface border border-hairline',
        subtle ? 'bg-bg-subtle' : 'bg-surface',
        elevation === 1 && 'shadow-elev-1',
        elevation === 2 && 'shadow-elev-2',
        CARD_PADDING[padding]
      )}
    >
      {children}
    </div>
  );
}

export interface FormSectionProps {
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  children: ReactNode;
}

/**
 * 設定画面の各セクションを統一リズムで構成する Paper カード。
 */
export function FormSection({ title, description, badge, children }: FormSectionProps) {
  return (
    <section className='rounded-surface border border-hairline bg-surface p-[var(--rb-space-card)] shadow-elev-2'>
      <div className='mb-6'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <h2 className='m-0 text-[17px] font-semibold tracking-[-0.01em] text-fg leading-[1.4]'>
            {title}
          </h2>
          {badge}
        </div>
        {description && (
          <p className='mt-1.5 mb-0 text-[13.5px] leading-[1.65] text-fg-muted'>{description}</p>
        )}
      </div>
      <div className='flex flex-col gap-[var(--rb-space-field)]'>{children}</div>
    </section>
  );
}

export function FormDescription({ children }: { children: ReactNode }) {
  return <p className='m-0 text-[13px] leading-[1.65] text-fg-muted'>{children}</p>;
}
