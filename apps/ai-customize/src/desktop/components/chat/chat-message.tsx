import { Badge, Button } from '@repo/design-system';
import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { splitTextBlocks } from '@/lib/ai/text-blocks';
import { t } from '@/lib/i18n';

function CodeBlock(props: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(props.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className='overflow-hidden rounded-control border border-hairline bg-bg-subtle'>
      <div className='flex items-center justify-between gap-2 border-b border-hairline bg-surface-subtle px-3 py-1.5'>
        <Badge tone='neutral' mono>
          {props.language || 'text'}
        </Badge>
        <Button
          variant='ghost'
          size='sm'
          startIcon={
            copied ? (
              <Check className='size-3.5 text-success-fg' strokeWidth={2} />
            ) : (
              <Copy className='size-3.5' strokeWidth={1.75} />
            )
          }
          onClick={() => void copy()}
        >
          {t(copied ? 'desktop.chat.code.copied' : 'desktop.chat.code.copy')}
        </Button>
      </div>
      <pre
        // biome-ignore lint/a11y/noNoninteractiveTabindex: キーボードで長いコードブロックをスクロールできるようにする
        tabIndex={0}
        className='m-0 max-h-96 overflow-auto p-3 font-mono text-xs leading-[1.55] whitespace-pre text-fg [tab-size:2] focus-visible:outline-none focus-visible:shadow-focus-inset'
      >
        <code>{props.code}</code>
      </pre>
    </div>
  );
}

/**
 * 利用者とAIの発言
 *
 * AIの返答はMarkdownとして解釈せず、コードブロックだけを分けてテキストとして描く(HTMLを差し込まない)
 */
export function ChatMessage(props: { from: 'user' | 'assistant'; text: string }) {
  if (props.from === 'user') {
    return (
      <div className='ml-auto max-w-[82%] shrink-0 rounded-control border border-primary-border bg-primary-wash px-3.5 py-2.5 text-sm leading-[1.6] whitespace-pre-wrap text-fg wrap-anywhere'>
        {props.text}
      </div>
    );
  }
  return (
    <div className='flex shrink-0 flex-col gap-2.5 text-sm leading-[1.65] whitespace-pre-wrap text-fg wrap-anywhere'>
      {splitTextBlocks(props.text).map((block, index) =>
        block.type === 'code' ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: 発言の中の順序は変わらない
          <CodeBlock key={index} language={block.language} code={block.code} />
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: 発言の中の順序は変わらない
          <span key={index}>{block.text}</span>
        )
      )}
    </div>
  );
}
