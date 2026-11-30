import { TooltipIcon } from '@/lib/components/tooltip-icon';
import type { TooltipDesign } from '@/schema/plugin-config';

type Props = { design: TooltipDesign };

export default function TooltipIconContainerMemo({ design }: Props) {
  if (design.type !== 'icon') {
    return null;
  }
  return (
    <TooltipIcon
      iconType={design.iconType}
      iconColor={design.iconColor}
      iconSize={design.iconSize}
    />
  );
}
