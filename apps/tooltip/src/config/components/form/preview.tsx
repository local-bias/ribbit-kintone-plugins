import { css } from '@emotion/css';
import { useAtomValue } from '@repo/jotai';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  commonDesignAtom,
  resolvedSelectedConditionDesignAtom,
  selectedConditionAtom,
} from '@/config/states/plugin';
import { TooltipHtmlContent } from '@/lib/components/tooltip-html-content';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { sanitizeMaxWidth } from '@/lib/plugin';
import { getTooltipContentHtml } from '@/lib/tooltip-content';
import { ICON_SIZE_SPECS } from '@/lib/tooltip-presets';
import { isTooltipContentEmpty } from '@/lib/tooltip-warnings';
import type { TooltipDesign, TooltipPlacement } from '@/schema/plugin-config';

type RadixSide = 'top' | 'bottom' | 'left' | 'right';

function toRadixSide(placement: TooltipPlacement): RadixSide | undefined {
  return placement === 'auto' ? undefined : placement;
}

function PreviewVisual({ design }: { design: TooltipDesign }) {
  if (design.type === 'emoji') {
    const fontSize = ICON_SIZE_SPECS[design.iconSize]?.emojiPx ?? ICON_SIZE_SPECS.md.emojiPx;
    return (
      <span className='cursor-pointer' style={{ fontSize: `${fontSize}px`, lineHeight: 1 }}>
        {design.emoji}
      </span>
    );
  }
  return (
    <TooltipIcon
      iconType={design.iconType}
      iconColor={design.iconColor}
      iconSize={design.iconSize}
    />
  );
}

export function DesignPreview({ design, html }: { design: TooltipDesign; html: string }) {
  const side = toRadixSide(design.placement);
  const safeMaxWidth = sanitizeMaxWidth(design.maxWidth);
  const contentHtml = isTooltipContentEmpty(html)
    ? '<p>ここに設定したヒントが表示されます。</p>'
    : html;
  const isClickStyle = design.trigger === 'click' || design.trigger === 'focus';

  const hintText =
    design.trigger === 'hover'
      ? 'アイコンにカーソルを合わせて確認してください'
      : design.trigger === 'click'
        ? 'アイコンをクリックして開閉を確認してください'
        : 'プレビューではアイコンクリックで確認できます（実画面では入力欄フォーカス時に自動表示）';

  const contentClass = css`
    width: fit-content;
    max-width: min(${safeMaxWidth + 28}px, calc(100vw - 32px));
    border: 1px solid rgb(0 0 0 / 12%);
    box-shadow: 0 6px 18px rgb(0 0 0 / 16%);
  `;

  return (
    <div className='flex items-center gap-4'>
      <div className='w-28 h-24 grid place-items-center border border-gray-200 rounded-md bg-gray-50'>
        {isClickStyle ? (
          <Popover>
            <PopoverTrigger type='button' className='grid place-items-center cursor-pointer'>
              <PreviewVisual design={design} />
            </PopoverTrigger>
            <PopoverContent
              side={side}
              avoidCollisions
              className={contentClass}
              style={{
                backgroundColor: design.backgroundColor,
                color: design.foregroundColor,
              }}
            >
              <TooltipHtmlContent html={contentHtml} maxWidth={design.maxWidth} />
            </PopoverContent>
          </Popover>
        ) : (
          <TooltipProvider>
            <Tooltip delayDuration={0}>
              <TooltipTrigger type='button' className='grid place-items-center cursor-pointer'>
                <PreviewVisual design={design} />
              </TooltipTrigger>
              <TooltipContent
                side={side}
                avoidCollisions
                className={contentClass}
                style={{
                  backgroundColor: design.backgroundColor,
                  color: design.foregroundColor,
                }}
              >
                <TooltipHtmlContent html={contentHtml} maxWidth={design.maxWidth} />
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>
      <div className='text-xs text-gray-500'>{hintText}</div>
    </div>
  );
}

export function CommonDesignPreview() {
  const design = useAtomValue(commonDesignAtom);
  return (
    <DesignPreview
      design={design}
      html='<p><strong>共通デザインのプレビュー</strong></p><p>ここで設定したデザインが「共通設定を使用」している各フィールドに反映されます。</p>'
    />
  );
}

export default function Preview() {
  const condition = useAtomValue(selectedConditionAtom);
  const design = useAtomValue(resolvedSelectedConditionDesignAtom);
  const tooltipHtml = getTooltipContentHtml(condition);

  return <DesignPreview design={design} html={tooltipHtml} />;
}
