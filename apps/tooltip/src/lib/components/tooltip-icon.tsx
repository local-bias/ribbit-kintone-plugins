import {
  CheckCircleIcon,
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
  QuestionMarkCircleIcon,
} from '@heroicons/react/24/solid';
import { ICON_SIZE_SPECS } from '@/lib/tooltip-presets';
import type { IconSize, IconType } from '@/schema/plugin-config';

type Props = {
  iconType: IconType;
  iconColor: string;
  iconSize?: IconSize;
};

export function TooltipIcon({ iconType, iconColor, iconSize = 'md' }: Props) {
  const px = ICON_SIZE_SPECS[iconSize]?.iconPx ?? ICON_SIZE_SPECS.md.iconPx;
  const style = { width: `${px}px`, height: `${px}px`, flexShrink: 0 } as const;

  switch (iconType) {
    case 'help':
      return <QuestionMarkCircleIcon style={style} fill={iconColor} />;
    case 'warning':
      return <ExclamationCircleIcon style={style} fill={iconColor} />;
    case 'error':
      return <ExclamationTriangleIcon style={style} fill={iconColor} />;
    case 'success':
      return <CheckCircleIcon style={style} fill={iconColor} />;
    default:
      return <InformationCircleIcon style={style} fill={iconColor} />;
  }
}
