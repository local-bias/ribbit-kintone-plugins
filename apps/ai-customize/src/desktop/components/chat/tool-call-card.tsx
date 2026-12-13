import { Badge, type BadgeTone } from '@repo/design-system';
import { AlertTriangle, Check, ChevronRight, Clock, Loader2, Minus, Wrench, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ToolStatus } from '@/lib/ai/chat-items';
import { isWriteToolName } from '@/lib/ai/write-approval';
import { t } from '@/lib/i18n';

/** 折りたたんだ中に出す結果の上限(長いJSONで画面を埋めない) */
const MAX_PREVIEW_CHARS = 2048;

const STATUS_TONE: Record<ToolStatus, BadgeTone> = {
  done: 'success',
  error: 'destructive',
  denied: 'neutral',
  'awaiting-approval': 'warning',
  running: 'primary',
  interrupted: 'neutral',
};

const STATUS_ICON: Record<ToolStatus, ReactNode> = {
  done: <Check className='size-3' strokeWidth={2.25} />,
  error: <AlertTriangle className='size-3' strokeWidth={2} />,
  denied: <X className='size-3' strokeWidth={2.25} />,
  'awaiting-approval': <Clock className='size-3' strokeWidth={2} />,
  running: <Loader2 className='size-3 animate-spin' strokeWidth={2} />,
  interrupted: <Minus className='size-3' strokeWidth={2} />,
};

const TOOL_LABEL_KEYS = {
  get_app_context: 'desktop.chat.tool.get_app_context',
  get_form_fields: 'desktop.chat.tool.get_form_fields',
  get_form_layout: 'desktop.chat.tool.get_form_layout',
  get_views: 'desktop.chat.tool.get_views',
  query_dom: 'desktop.chat.tool.query_dom',
  list_assets: 'desktop.chat.tool.list_assets',
  read_asset: 'desktop.chat.tool.read_asset',
  get_record_sample: 'desktop.chat.tool.get_record_sample',
  preview_css: 'desktop.chat.tool.preview_css',
  write_asset: 'desktop.chat.tool.write_asset',
  set_asset_state: 'desktop.chat.tool.set_asset_state',
  delete_asset: 'desktop.chat.tool.delete_asset',
} as const;

export const toolLabel = (toolName: string): string =>
  toolName in TOOL_LABEL_KEYS
    ? t(TOOL_LABEL_KEYS[toolName as keyof typeof TOOL_LABEL_KEYS])
    : toolName;

/** ツールの状態の表示。書き込みの却下は「却下した」、保存を拒否した結果は「保存されなかった」と出す */
const statusLabel = (toolName: string, status: ToolStatus, output: unknown): string => {
  if (isWriteToolName(toolName)) {
    if (status === 'denied') return t('desktop.chat.tool.status.deniedWrite');
    if (status === 'done' && (output as { status?: unknown } | null)?.status === 'rejected') {
      return t('desktop.chat.tool.status.rejected');
    }
  }
  return t(`desktop.chat.tool.status.${status}`);
};

const preview = (value: unknown): string => {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  return text.length > MAX_PREVIEW_CHARS ? `${text.slice(0, MAX_PREVIEW_CHARS)}…` : text;
};

/**
 * AIのツール呼び出し1件(既定は折りたたみ)。往復ごとに積まれるので、ストリーミングの代わりの進捗にもなる
 *
 * @see docs/06-ui.md 6章
 */
export function ToolCallCard(props: {
  toolName: string;
  input: unknown;
  status: ToolStatus;
  output?: unknown;
}) {
  const { toolName, input, status, output } = props;
  return (
    <details className='group shrink-0 overflow-hidden rounded-control border border-hairline bg-bg-subtle text-xs'>
      <summary className='flex cursor-pointer list-none items-center gap-2 px-3 py-2 text-fg-body hover:bg-surface-subtle focus-visible:outline-none focus-visible:shadow-focus-inset [&::-webkit-details-marker]:hidden'>
        <ChevronRight
          className='size-3.5 shrink-0 text-fg-muted transition-transform duration-150 group-open:rotate-90'
          strokeWidth={2}
          aria-hidden='true'
        />
        <Wrench className='size-3.5 shrink-0 text-fg-muted' strokeWidth={1.75} aria-hidden='true' />
        <span className='min-w-0 flex-1 truncate font-medium text-fg'>{toolLabel(toolName)}</span>
        <Badge tone={STATUS_TONE[status]} icon={STATUS_ICON[status]}>
          {statusLabel(toolName, status, output)}
        </Badge>
      </summary>
      <div className='border-t border-hairline bg-surface p-3'>
        <div className='font-semibold text-fg-muted'>{t('desktop.chat.tool.input')}</div>
        <pre className='mt-1 mb-0 max-h-60 overflow-auto rounded-control border border-hairline bg-bg-subtle p-2 font-mono text-2xs leading-[1.5] whitespace-pre-wrap text-fg wrap-anywhere'>
          {preview(input)}
        </pre>
        {output !== undefined && (
          <>
            <div className='mt-2.5 font-semibold text-fg-muted'>
              {t('desktop.chat.tool.output')}
            </div>
            <pre className='mt-1 mb-0 max-h-60 overflow-auto rounded-control border border-hairline bg-bg-subtle p-2 font-mono text-2xs leading-[1.5] whitespace-pre-wrap text-fg wrap-anywhere'>
              {preview(output)}
            </pre>
          </>
        )}
      </div>
    </details>
  );
}
