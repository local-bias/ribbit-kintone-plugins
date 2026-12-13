import { Alert, Button, EmptyState, Tooltip } from '@repo/design-system';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  ChevronRight,
  Info,
  Loader2,
  RotateCcw,
  SendHorizontal,
  Sparkles,
  Square,
} from 'lucide-react';
import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { ConnectionCheck } from '@/components/connection-check';
import { detectScreen } from '@/lib/ai/chat-availability';
import { toChatItems } from '@/lib/ai/chat-items';
import { canSend, messagesForGeneration, nextPendingApproval } from '@/lib/ai/chat-session';
import { conversationEnabled } from '@/lib/ai/conversation';
import { PLUGIN_ID } from '@/lib/global';
import { t } from '@/lib/i18n';
import type { AssetScreen } from '@/schema/asset';
import { cssPreview } from '../../chat/css-preview';
import {
  chatConfigAtom,
  chatStateAtom,
  consultationApprovalAtom,
  continueChatAtom,
  conversationWarningAtom,
  generationStartedAtAtom,
  inflightMessagesAtom,
  newConversationAtom,
  retryChatAtom,
  sendMessageAtom,
  stopGenerationAtom,
} from '../../states/chat';
import { servicesAtom } from '../../states/launcher';
import { isTrustedEvent } from '../use-edit-action';
import { ApprovalCard } from './approval-card';
import { ChatMessage } from './chat-message';
import { ToolCallCard } from './tool-call-card';

const SCREEN_KEYS: Record<AssetScreen, Parameters<typeof t>[0]> = {
  index: 'desktop.detail.screen.index',
  detail: 'desktop.detail.screen.detail',
  create: 'desktop.detail.screen.create',
  edit: 'desktop.detail.screen.edit',
};

/** 生成を始めてからの経過秒数(ストリーミングが無いぶん、待っていることを見せる) */
const useElapsedSeconds = (startedAt: number | null): number => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startedAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
};

/** 対象と送信先。何がどこへ送られるかを常に見せる(docs/08-security.md 6章) */
function ChatContext(props: { destination: string }) {
  const services = useAtomValue(servicesAtom);
  const { screen } = detectScreen(location.href);
  return (
    <div className='shrink-0 border-b border-hairline bg-bg-subtle px-5 py-2.5 text-xs text-fg-muted'>
      <div className='flex flex-col gap-1'>
        <span className='wrap-anywhere'>
          {t('desktop.chat.context', services?.target.appId ?? '', t(SCREEN_KEYS[screen]))} ·{' '}
          {t('desktop.chat.destination', props.destination)} ·{' '}
          {t(
            services?.common.sendsRecordToAi
              ? 'desktop.chat.recordSending.on'
              : 'desktop.chat.recordSending.off'
          )}
        </span>
        {services?.common.providerType === 'kintone' && (
          <span>{t('desktop.chat.kintoneCredits', services.common.kintoneModel)}</span>
        )}
        {services && conversationEnabled(services.common) && (
          <span>{t('conversation.notice')}</span>
        )}
        <details className='group'>
          <summary className='inline-flex cursor-pointer list-none items-center gap-1 font-medium text-fg-body hover:text-primary [&::-webkit-details-marker]:hidden'>
            <ChevronRight
              className='size-3.5 transition-transform duration-150 group-open:rotate-90'
              strokeWidth={2}
              aria-hidden='true'
            />
            <Info className='size-3.5' strokeWidth={1.75} aria-hidden='true' />
            <span>{t('desktop.chat.dataPolicy')}</span>
          </summary>
          <div className='mt-2 flex max-h-48 flex-col gap-2.5 overflow-y-auto overscroll-contain pl-4'>
            <ul className='m-0 flex flex-col gap-0.5 pl-4'>
              <li>{t('desktop.chat.dataPolicy.schema')}</li>
              <li>{t('desktop.chat.dataPolicy.dom')}</li>
              <li>{t('desktop.chat.dataPolicy.records')}</li>
              <li>{t('desktop.chat.dataPolicy.code')}</li>
              <li>{t('desktop.chat.dataPolicy.assets')}</li>
              <li>{t('desktop.chat.dataPolicy.user')}</li>
            </ul>
            {services && (
              <ConnectionCheck
                common={services.common}
                auth={{ pluginId: PLUGIN_ID }}
                version={services.common}
              />
            )}
          </div>
        </details>
      </div>
    </div>
  );
}

/** 生成中・中断・失敗の表示 */
function ChatStatus() {
  const state = useAtomValue(chatStateAtom);
  const startedAt = useAtomValue(generationStartedAtAtom);
  const elapsed = useElapsedSeconds(startedAt);
  const continueChat = useSetAtom(continueChatAtom);
  const retry = useSetAtom(retryChatAtom);

  if (state.status === 'generating') {
    return (
      <output className='inline-flex items-center gap-2 text-xs font-medium text-fg-muted'>
        <Loader2
          className='size-3.5 animate-spin text-primary'
          strokeWidth={2}
          aria-hidden='true'
        />
        <span className='tabular-nums'>{t('desktop.chat.thinking', String(elapsed))}</span>
      </output>
    );
  }
  if (state.status === 'step-limit') {
    return (
      <Alert
        tone='info'
        action={
          <Button
            variant='outline'
            size='sm'
            // 続けるとAIの呼び出し(費用)が起きるため、利用者の操作だけを受け付ける
            onClick={(event: MouseEvent) => {
              if (isTrustedEvent(event)) void continueChat();
            }}
          >
            {t('desktop.chat.continue')}
          </Button>
        }
      >
        {t('desktop.chat.stepLimit')}
      </Alert>
    );
  }
  if (state.status === 'error' && state.error !== null) {
    return (
      <Alert
        tone='destructive'
        action={
          state.error.retryable ? (
            <Button
              variant='outline'
              size='sm'
              onClick={(event: MouseEvent) => {
                if (isTrustedEvent(event)) void retry();
              }}
            >
              {t('desktop.chat.retry')}
            </Button>
          ) : undefined
        }
      >
        <div>{t(`desktop.chat.error.${state.error.kind}`)}</div>
        {state.error.detail !== '' && (
          <div className='mt-1 font-mono text-xs break-all opacity-85'>{state.error.detail}</div>
        )}
      </Alert>
    );
  }
  if (state.notice !== null) {
    return <Alert tone='warning'>{t(`desktop.chat.notice.${state.notice}`)}</Alert>;
  }
  return null;
}

/**
 * CSSのプレビュー中であることと、解除ボタン
 *
 * パネルを閉じたとき・画面を移ったときにも外す(プレビューは保存していない一時的な見た目)
 */
function PreviewBar() {
  const preview = useSyncExternalStore(cssPreview.subscribe, cssPreview.get);
  // パネルを閉じた・タブを移ったら外す(画面の移動では`cssPreview`が自分で外す)
  useEffect(() => () => cssPreview.clear(), []);
  if (preview === null) return null;
  return (
    <div className='shrink-0 border-b border-hairline'>
      <Alert
        tone='info'
        compact
        action={
          // 解除は安全側の操作なので、利用者の操作かを問わない
          <Button variant='outline' size='sm' onClick={() => cssPreview.clear()}>
            {t('desktop.chat.preview.clear')}
          </Button>
        }
      >
        {t('desktop.chat.preview.active')}
      </Alert>
    </div>
  );
}

/** IMEが変換中のキー入力で報告する`keyCode`(Safariは確定のEnterで`isComposing`がfalseになる) */
const IME_PROCESS_KEY_CODE = 229;

function ChatInput() {
  const state = useAtomValue(chatStateAtom);
  const send = useSetAtom(sendMessageAtom);
  const stop = useSetAtom(stopGenerationAtom);
  const [text, setText] = useState('');
  const generating = state.status === 'generating';
  const sendable = canSend(state) && text.trim() !== '';

  const submit = () => {
    if (!sendable) return;
    const value = text;
    setText('');
    void send(value);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // IMEの変換確定のEnterでは送らない
    if (
      event.key !== 'Enter' ||
      event.shiftKey ||
      event.nativeEvent.isComposing ||
      event.keyCode === IME_PROCESS_KEY_CODE
    ) {
      return;
    }
    event.preventDefault();
    if (!isTrustedEvent(event)) return;
    submit();
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (isTrustedEvent(event)) submit();
      }}
      className='flex shrink-0 items-end gap-2.5 border-t border-hairline bg-surface px-5 py-3.5'
    >
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={t('desktop.chat.placeholder')}
        aria-label={t('desktop.chat.input')}
        rows={2}
        className='min-h-11 max-h-40 min-w-0 flex-1 resize-y rounded-control border border-border bg-surface px-3.5 py-2.5 text-sm leading-[1.55] text-fg outline-none transition-[border-color,box-shadow] duration-150 ease-[var(--rb-ease)] placeholder:text-fg-subtle hover:border-border-strong focus:border-primary focus:shadow-focus'
      />
      {generating ? (
        <Tooltip content={t('desktop.chat.stopHint')} placement='top'>
          <Button
            variant='outline'
            size='md'
            startIcon={<Square className='size-3.5' strokeWidth={2} />}
            onClick={() => stop()}
          >
            {t('desktop.chat.stop')}
          </Button>
        </Tooltip>
      ) : (
        <Button
          variant='primary'
          size='md'
          type='submit'
          disabled={!sendable}
          endIcon={<SendHorizontal className='size-4' strokeWidth={1.75} />}
        >
          {t('desktop.chat.send')}
        </Button>
      )}
    </form>
  );
}

/**
 * AIと会話してカスタマイズを作るパネル
 *
 * - ストリーミングは使わない。ツールの往復ごとにカードが積まれ、経過秒数を出す
 * - 送信を伴う読み取り(コード本文・レコードの値)と書き込み(登録・変更・削除)は、1件ずつ承認してから行う
 * - CSSのプレビューは、パネルを閉じる・画面を移ると外れる
 *
 * @see docs/06-ui.md 6章
 */
export function ChatPanel() {
  const config = useAtomValue(chatConfigAtom);
  const warning = useAtomValue(conversationWarningAtom);
  const consultation = useAtomValue(consultationApprovalAtom);
  const state = useAtomValue(chatStateAtom);
  const newConversation = useSetAtom(newConversationAtom);
  const endRef = useRef<HTMLDivElement>(null);
  const inflight = useAtomValue(inflightMessagesAtom);
  // 生成中は、終わったstepのツール呼び出しを往復ごとに見せる(履歴には全体が成功してから入る)
  const items = useMemo(
    () =>
      toChatItems([...messagesForGeneration(state), ...inflight], {
        generating: state.status === 'generating',
      }),
    [state, inflight]
  );
  const pending = nextPendingApproval(state);

  // 新しい発言・ツールの結果が積まれたら末尾を見せる
  // biome-ignore lint/correctness/useExhaustiveDependencies: 項目の数と状態が変わったときだけ
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [items.length, state.status]);

  if (config === null || !config.ok) {
    return (
      <div className='p-5'>
        <Alert tone='info'>{t('desktop.chat.notConfigured')}</Alert>
      </div>
    );
  }
  const destination =
    'url' in config.endpoint ? new URL(config.endpoint.url).host : t('config.ai.provider.kintone');

  return (
    <div className='flex min-h-0 flex-1 flex-col'>
      <ChatContext destination={destination} />
      <PreviewBar />
      <div className='min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4'>
        <div className='flex min-h-full flex-col gap-3.5'>
          {items.length === 0 ? (
            <div className='my-auto'>
              <EmptyState
                size='sm'
                icon={<Sparkles className='size-5 text-primary' strokeWidth={1.75} />}
                title={t('desktop.chat.empty')}
                description={t('desktop.chat.empty.write')}
              />
            </div>
          ) : (
            items.map((item) =>
              item.kind === 'tool' ? (
                <ToolCallCard
                  key={item.id}
                  toolName={item.toolName}
                  input={item.input}
                  status={item.status}
                  output={item.output}
                />
              ) : (
                <ChatMessage
                  key={item.id}
                  from={item.kind === 'user' ? 'user' : 'assistant'}
                  text={item.text}
                />
              )
            )
          )}
          {warning && <Alert tone='warning'>{warning}</Alert>}
          {pending && pending.approvalId === consultation && state.messages.length > 2 && (
            <Alert tone='info'>{t('conversation.resend')}</Alert>
          )}
          {pending !== null && (
            <ApprovalCard key={pending.approvalId} approval={pending} destination={destination} />
          )}
          <ChatStatus />
          <div ref={endRef} />
        </div>
      </div>
      <div className='flex shrink-0 items-center justify-between gap-3 border-t border-hairline bg-bg-subtle px-5 py-1.5 text-xs text-fg-muted'>
        <span className='tabular-nums'>
          {state.usage.inputTokens + state.usage.outputTokens > 0 &&
            t(
              'desktop.chat.usage',
              state.usage.inputTokens.toLocaleString(),
              state.usage.outputTokens.toLocaleString()
            )}
        </span>
        <Button
          variant='ghost'
          size='sm'
          disabled={state.messages.length === 0}
          startIcon={<RotateCcw className='size-3.5' strokeWidth={1.75} />}
          onClick={(event: MouseEvent) => {
            if (isTrustedEvent(event)) newConversation();
          }}
        >
          {t('desktop.chat.newConversation')}
        </Button>
      </div>
      <ChatInput />
    </div>
  );
}
