import { DEFAULT_MAX_WIDTH, sanitizeMaxWidth } from '@/lib/plugin';
import { sanitizeTooltipHtml } from '@/lib/tooltip-html';

type Props = {
  html: string;
  maxWidth?: number;
  className?: string;
};

export function TooltipHtmlContent(props: Props) {
  const resolvedMaxWidth = sanitizeMaxWidth(props.maxWidth ?? DEFAULT_MAX_WIDTH);
  return (
    <div
      className={props.className ? `rb-tooltip-html ${props.className}` : 'rb-tooltip-html'}
      style={{ maxWidth: `min(${resolvedMaxWidth}px, calc(100vw - 48px))` }}
      dangerouslySetInnerHTML={{ __html: sanitizeTooltipHtml(props.html) }}
    />
  );
}
