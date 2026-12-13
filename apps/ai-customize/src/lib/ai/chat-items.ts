import type { ModelMessage } from 'ai';

/**
 * 会話履歴(`ModelMessage`)から、チャット画面に並べる項目を作ります(純粋関数)
 *
 * AI SDKのmessage partをそのまま画面へ渡さず、表示用の判別共用体にする(docs/07b 4章)。
 * 承認の要求と応答はツールの状態としてまとめ、ツールの結果は対応する呼び出しのカードに付ける
 */

export type ToolStatus =
  | 'done'
  | 'error'
  /** 利用者が却下した */
  | 'denied'
  | 'awaiting-approval'
  /** 承認したが、まだ結果が無い(生成中) */
  | 'running'
  /** 結果が無いまま終わった(中断など) */
  | 'interrupted';

export type ChatItem =
  | { kind: 'user'; id: string; text: string }
  | { kind: 'assistant'; id: string; text: string }
  | {
      kind: 'tool';
      id: string;
      toolCallId: string;
      toolName: string;
      input: unknown;
      status: ToolStatus;
      approved?: boolean;
      /** 結果(エラーならその説明)。承認待ち・却下では無い */
      output?: unknown;
    };

const toText = (content: ModelMessage['content']): string =>
  typeof content === 'string'
    ? content
    : content.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('');

type ToolItem = Extract<ChatItem, { kind: 'tool' }>;

/** IDが再利用されても以前のカードを上書きしないよう、出現順に直近の呼び出しへ結び付ける。 */
export const toChatItems = (
  messages: readonly ModelMessage[],
  options: { generating: boolean }
): ChatItem[] => {
  const items: ChatItem[] = [];
  const calls = new Map<string, ToolItem>();
  const approvals = new Map<string, ToolItem>();
  const pending = options.generating ? 'running' : 'interrupted';
  messages.forEach((message, index) => {
    if (message.role === 'user') {
      calls.clear();
      approvals.clear();
      items.push({ kind: 'user', id: `m${index}`, text: toText(message.content) });
      return;
    }
    if (message.role === 'system') return;
    if (typeof message.content === 'string') {
      items.push({ kind: 'assistant', id: `m${index}`, text: message.content });
      return;
    }
    message.content.forEach((part, position) => {
      const id = `m${index}-${position}`;
      if (part.type === 'text' && part.text.trim()) {
        items.push({ kind: 'assistant', id, text: part.text });
      } else if (part.type === 'tool-call') {
        const item: ToolItem = {
          kind: 'tool',
          id,
          toolCallId: part.toolCallId,
          toolName: part.toolName,
          input: part.input,
          status: pending,
        };
        calls.set(part.toolCallId, item);
        items.push(item);
      } else if (part.type === 'tool-approval-request') {
        const item = calls.get(part.toolCallId);
        if (!item) return;
        item.status = 'awaiting-approval';
        approvals.set(part.approvalId, item);
      } else if (part.type === 'tool-approval-response') {
        const item = approvals.get(part.approvalId);
        if (!item) return;
        item.approved = part.approved;
        item.status = part.approved ? pending : 'denied';
      } else if (part.type === 'tool-result') {
        const item = calls.get(part.toolCallId);
        if (!item) return;
        const { output } = part;
        item.status =
          output.type === 'execution-denied'
            ? 'denied'
            : output.type === 'error-text' || output.type === 'error-json'
              ? 'error'
              : 'done';
        if ('value' in output) item.output = output.value;
      }
    });
  });
  return items;
};
