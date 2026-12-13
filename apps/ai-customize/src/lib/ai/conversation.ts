import type { ModelMessage } from 'ai';
import type { AssetScope } from '@/schema/asset';
import type { PluginCommonConfig } from '@/schema/plugin-config';
import { toChatItems } from './chat-items';
import { type ChatState, createChatState } from './chat-session';
import { PROVIDER_TYPES } from './providers';

export const MAX_CONVERSATION_BYTES = 128 * 1024;
const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text).byteLength;

export const conversationEnabled = (common: PluginCommonConfig) =>
  common.savesConversation && common.conversationFieldCode !== '';

export const modelName = (common: PluginCommonConfig) =>
  common.providerType === 'kintone'
    ? common.kintoneModel
    : (common.providerType === 'azure-openai' ? common.azureDeploymentName : common.model).trim();

const digest = async (text: string) => {
  const hash = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

type TextTurn = { role: 'user' | 'assistant'; content: string };
type AuditTurn = {
  role: 'tool';
  name: string;
  status: string;
  resultHash?: string;
  codeHash?: string;
  codeLength?: number;
  approved?: boolean;
  approver?: string;
};

const tools = new Set([
  'get_app_context',
  'get_form_fields',
  'get_form_layout',
  'get_views',
  'query_dom',
  'get_record_sample',
  'list_assets',
  'read_asset',
  'preview_css',
  'write_asset',
  'set_asset_state',
  'delete_asset',
]);

/** 本文は自分用のみ。ツール引数・結果・承認理由・推論などの自由記述は永続化しない。 */
export const serializeConversation = async (
  messages: readonly ModelMessage[],
  scope: AssetScope,
  common: PluginCommonConfig,
  loginUserCode: string
): Promise<string | null> => {
  const turns: (TextTurn | AuditTurn)[] = [];
  for (const item of toChatItems(messages, { generating: false })) {
    if (item.kind !== 'tool') {
      if (scope === 'private' && item.text.trim())
        turns.push({ role: item.kind, content: item.text });
      continue;
    }
    if (!tools.has(item.toolName)) continue;
    const { approved } = item;
    const code = (item.input as { code?: unknown } | null)?.code;
    const rejected = (item.output as { status?: unknown } | null)?.status === 'rejected';
    turns.push({
      role: 'tool',
      name: item.toolName,
      status: rejected ? 'rejected' : item.status,
      ...(approved === undefined ? {} : { approved, approver: loginUserCode }),
      ...(item.output === undefined
        ? {}
        : { resultHash: await digest(JSON.stringify(item.output)) }),
      ...(item.toolName === 'write_asset' && typeof code === 'string'
        ? { codeHash: await digest(code), codeLength: code.length }
        : {}),
    });
  }
  const header = {
    schemaVersion: 1,
    mode: scope === 'public' ? 'audit' : 'private-full',
    provider: common.providerType,
    model: modelName(common),
    savedAt: new Date().toISOString(),
  };
  // 直近の発言単位で残す。最新の依頼と回答すら収まらなければ既存ログを上書きしない。
  const sizes = turns.map((turn) => bytes(JSON.stringify(turn)) + 1);
  let total = sizes.reduce((a, b) => a + b, 0);
  let removed = 0;
  while (removed < turns.length) {
    const meta = { ...header, compaction: { removed } };
    if (total + bytes(JSON.stringify({ ...meta, turns: [] })) <= MAX_CONVERSATION_BYTES) {
      return JSON.stringify({ ...meta, turns: turns.slice(removed) });
    }
    do {
      total -= sizes[removed] ?? 0;
      removed++;
    } while (scope === 'private' && removed < turns.length && turns[removed]?.role !== 'user');
  }
  return null;
};

/** 管理アプリのJSONは信頼せず、本文だけから新しいメッセージを組み立てる。 */
export const restoreConversation = (raw: string): TextTurn[] | null => {
  if (raw === '') return [];
  if (bytes(raw) > MAX_CONVERSATION_BYTES) return null;
  try {
    const log = JSON.parse(raw);
    if (log?.schemaVersion !== 1 || !Array.isArray(log.turns)) return null;
    if (log.mode === 'audit') return [];
    if (log.mode !== 'private-full') return null;
    const messages: TextTurn[] = [];
    for (const turn of log.turns) {
      if (turn?.role === 'tool') continue;
      if ((turn?.role !== 'user' && turn?.role !== 'assistant') || typeof turn.content !== 'string')
        return null;
      messages.push({ role: turn.role, content: turn.content });
    }
    return messages;
  } catch {
    return null;
  }
};

/** 詳細からの相談も通常のread_asset承認で開始し、最新コードは承認後にSDKが取り直す。 */
export const createConsultation = (id: string, history: TextTurn[], prompt: string): ChatState => {
  const toolCallId = crypto.randomUUID();
  const approvalId = crypto.randomUUID();
  const toolName = 'read_asset';
  const input = { id };
  return {
    ...createChatState(),
    status: 'awaiting-approval',
    messages: [
      ...history,
      { role: 'user', content: prompt },
      {
        role: 'assistant',
        content: [
          { type: 'tool-call', toolCallId, toolName, input },
          { type: 'tool-approval-request', toolCallId, approvalId },
        ],
      },
    ],
    pending: [{ approvalId, toolCallId, toolName, input }],
  };
};

const HASH = /^[a-f0-9]{64}$/;
const statuses = new Set(['done', 'denied', 'rejected', 'error', 'interrupted']);

/** 公開前に旧ログを許可した監査項目から再構築する。不正なログから本文や任意の属性を引き継がない。 */
export const createPublicationAudit = async (raw: string, publishedBy: string) => {
  const base = {
    schemaVersion: 1,
    mode: 'audit',
    savedAt: new Date().toISOString(),
    publishedBy,
    previousHash: await digest(raw),
    turns: [],
  };
  if (bytes(raw) <= MAX_CONVERSATION_BYTES) {
    try {
      const log = JSON.parse(raw);
      if (
        log.schemaVersion === 1 &&
        (log.mode === 'private-full' || log.mode === 'audit') &&
        Array.isArray(log.turns)
      ) {
        const turns: AuditTurn[] = [];
        for (const item of log.turns) {
          if (item?.role !== 'tool' || !tools.has(item.name) || !statuses.has(item.status))
            continue;
          const turn: AuditTurn = { role: 'tool', name: item.name, status: item.status };
          if (typeof item.approved === 'boolean' && item.approver === publishedBy) {
            turn.approved = item.approved;
            turn.approver = publishedBy;
          }
          if (typeof item.resultHash === 'string' && HASH.test(item.resultHash))
            turn.resultHash = item.resultHash;
          if (typeof item.codeHash === 'string' && HASH.test(item.codeHash))
            turn.codeHash = item.codeHash;
          if (Number.isSafeInteger(item.codeLength) && item.codeLength >= 0)
            turn.codeLength = item.codeLength;
          turns.push(turn);
        }
        const audit = JSON.stringify({
          ...base,
          turns,
          provider: PROVIDER_TYPES.includes(log.provider) ? log.provider : undefined,
          model:
            typeof log.model === 'string' && /^[a-zA-Z0-9._:/-]{1,160}$/.test(log.model)
              ? log.model
              : undefined,
        });
        if (bytes(audit) <= MAX_CONVERSATION_BYTES) return audit;
      }
    } catch {
      // 解釈できない旧形式は元のJSONのハッシュだけを記録する。
    }
  }
  return JSON.stringify(base);
};
