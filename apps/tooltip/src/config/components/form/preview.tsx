import { Inline } from '@repo/design-system';
import { useAtomValue } from 'jotai';
import { TooltipPopup } from '@/components/tooltip-popup';
import {
  commonDesignAtom,
  resolvedSelectedConditionDesignAtom,
  selectedConditionAtom,
} from '@/config/states/plugin';
import { TooltipIcon } from '@/lib/components/tooltip-icon';
import { getTooltipContentHtml } from '@/lib/tooltip-content';
import { ICON_SIZE_SPECS } from '@/lib/tooltip-presets';
import { isTooltipContentEmpty } from '@/lib/tooltip-warnings';
import type { TooltipDesign } from '@/schema/plugin-config';

export function PreviewVisual({ design }: { design: TooltipDesign }) {
  if (design.type === 'emoji') {
    const fontSize = ICON_SIZE_SPECS[design.iconSize]?.emojiPx ?? ICON_SIZE_SPECS.md.emojiPx;
    return <span style={{ fontSize: `${fontSize}px`, lineHeight: 1 }}>{design.emoji}</span>;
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

  return (
    <Inline gap='md' align='center'>
      <div className='grid h-24 w-28 shrink-0 place-items-center rounded-control border border-hairline bg-bg-subtle'>
        <TooltipPopup
          mode={isClickStyle ? 'click' : 'hover'}
          design={design}
          html={contentHtml}
          trigger={<PreviewVisual design={design} />}
          inline
        />
      </div>
      <p className='m-0 text-xs leading-[1.6] text-fg-muted'>{hintText}</p>
    </Inline>
  );
}

export function CommonDesignPreview() {
  const design = useAtomValue(commonDesignAtom);
  return (
    <DesignPreview
      design={design}
      html='<p><strong>共通デザインのプレビュー</strong></p><p>ここで設定したデザインが「共通デザインを使用」が選択されている各フィールドに反映されます。</p>'
    />
  );
}

export default function Preview() {
  const condition = useAtomValue(selectedConditionAtom);
  const design = useAtomValue(resolvedSelectedConditionDesignAtom);
  const tooltipHtml = getTooltipContentHtml(condition);

  return <DesignPreview design={design} html={tooltipHtml} />;
}
