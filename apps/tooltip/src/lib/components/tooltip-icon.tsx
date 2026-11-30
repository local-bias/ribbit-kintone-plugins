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
  const className = 'transition-all rad:transition-all';

  switch (iconType) {
    case 'help':
      return <QuestionMarkCircleIcon className={className} style={style} fill={iconColor} />;
    case 'warning':
      return <ExclamationCircleIcon className={className} style={style} fill={iconColor} />;
    case 'error':
      return <ExclamationTriangleIcon className={className} style={style} fill={iconColor} />;
    case 'success':
      return <CheckCircleIcon className={className} style={style} fill={iconColor} />;
    default:
      return <InformationCircleIcon className={className} style={style} fill={iconColor} />;
  }
}
