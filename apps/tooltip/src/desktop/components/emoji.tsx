import type { FC } from 'react';
import { ICON_SIZE_SPECS } from '@/lib/tooltip-presets';
import type { TooltipDesign } from '@/schema/plugin-config';

type Props = { design: TooltipDesign };

const TooltipEmojiContainer: FC<Props> = ({ design }) => {
  if (design.type !== 'emoji') {
    return null;
  }
  const fontSize = ICON_SIZE_SPECS[design.iconSize]?.emojiPx ?? ICON_SIZE_SPECS.md.emojiPx;
  return (
    <span className='rad:cursor-pointer' style={{ fontSize: `${fontSize}px`, lineHeight: 1 }}>
      {design.emoji}
    </span>
  );
};

export default TooltipEmojiContainer;
