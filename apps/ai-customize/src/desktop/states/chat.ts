import type { ModelMessage } from 'ai';
import { atom } from 'jotai';
import { checkChatConfig } from '@/lib/ai/chat-availability';
import {
  type ApprovalDecision,
  appendUserMessage,
  applyAbort,
  applyGenerateError,
  applyGenerateOutcome,
  type ChatState,
  canSend,
  continueAfterStepLimit,
  createChatState,
  decideApproval,
  messagesForGeneration,
  remainingSteps,
  retryAfterError,
} from '@/lib/ai/chat-session';
import { conversationEnabled, createConsultation } from '@/lib/ai/conversation';
import type { SavedAsset } from '@/lib/ai/conversation-repository';
import type { AiError } from '@/lib/ai/errors';
import type { AssetChange } from '@/lib/ai/write-tools';
import { t } from '@/lib/i18n';
import type { Asset } from '@/schema/asset';
import { cssPreview } from '../chat/css-preview';
import type { ChatRuntime } from '../chat/runtime';
import {
  deletedAssetsAtom,
  openPanelAtom,
  panelStateAtom,
  reloadPanelAtom,
  selectedAssetIdAtom,
  servicesAtom,
  syncRuntimeAtom,
} from './launcher';

/**
 * チャットの状態
 *
 * 進行は`lib/ai/chat-session.ts`の純粋関数で決め、ここではAgentの呼び出し・中断・遅れて届いた結果の破棄を扱う。
 * `ai`本体は`services.createChatRuntime`が最初の送信で評価する(この状態からは型だけを参照する)
 *
 * @see docs/07-ai-tools.md 2章、docs/06-ui.md 6章
 */

export const chatStateAtom = atom<ChatState>(createChatState());

/** 生成を始めた時刻(経過秒数の表示に使う)。生成中でなければ`null` */
export const generationStartedAtAtom = atom<number | null>(null);

/** AIの設定と、APIキーの登録状況 */
export const chatConfigAtom = atom((get) => {
  const services = get(servicesAtom);
  return services === null ? null : checkChatConfig(services.common);
});

/** チャットを使えるか(許可リスト)。パネルやメニューを開いて初めて判定する */
export const canChatAtom = atom(async (get): Promise<boolean> => {
  const services = get(servicesAtom);
  return services === null ? false : services.loadCanChat();
});

/**
 * チャットを出すか(AIの設定とAPIキーの登録が済み、利用者がチャットを使える)
 *
 * 設定が済んでいなければ、権限の判定(アプリ管理者かの確認)もしない
 */
export const chatAvailableAtom = atom(async (get): Promise<boolean> => {
  const config = get(chatConfigAtom);
  if (config === null || !config.ok) return false;
  return get(canChatAtom);
});

/** 実行部分は画面(詳細⇄編集など)ごとに作る。システムプロンプトに画面とレコードIDを入れるため */
type RuntimeEntry = { key: string; runtime: Promise<ChatRuntime> };
const runtimeAtom = atom<RuntimeEntry | null>(null);
const abortControllerAtom = atom<AbortController | null>(null);
/** 生成のたびに増やす。止めた・新しい会話にした後に届いた結果を捨てるため */
const generationIdAtom = atom(0);
const savedAssetsAtom = atom<ReadonlyMap<string, SavedAsset>>(new Map());
export const conversationWarningAtom = atom<string | null>(null);
export const consultationApprovalAtom = atom<string | null>(null);

const UNKNOWN_ERROR = (detail: string): AiError => ({ kind: 'unknown', retryable: false, detail });

const runtimeKey = () => `${location.pathname}${location.hash}`;

/**
 * 生成中に終わったstepのメッセージ(往復ごとの進み具合を画面に出すため)
 *
 * 表示だけに使い、履歴には入れない。履歴は生成全体が成功したときにまとめて確定する
 */
export const inflightMessagesAtom = atom<ModelMessage[]>([]);

/**
 * AIが保存・削除したアセットを、一覧と実行基盤へ反映します
 *
 * 一覧を取り直し、CSSはその場で付け直す。評価済みのJSは取り消せないため、再読み込み待ちにする
 */
export const applyAssetChangeAtom = atom(null, async (_get, set, change: AssetChange) => {
  if (change.type === 'deleted') {
    set(deletedAssetsAtom, (deleted) => new Map(deleted).set(change.asset.id, change.asset));
  }
  set(reloadPanelAtom);
  const reloadJsIds =
    change.type === 'deleted'
      ? change.asset.kind === 'js'
        ? [change.asset.id]
        : []
      : change.reloadRequired
        ? [change.assetId]
        : [];
  await set(syncRuntimeAtom, { reloadJsIds });
});

/** いまの履歴でAgentを呼び、結果を状態へ反映します */
const generateAtom = atom(null, async (get, set) => {
  const services = get(servicesAtom);
  const config = get(chatConfigAtom);
  if (services === null || config === null || !config.ok) {
    set(chatStateAtom, (state) => applyGenerateError(state, UNKNOWN_ERROR('not-configured')));
    return;
  }
  // 生成中にもう一度呼ばれても、2つ目の生成を始めない
  if (get(abortControllerAtom) !== null) return;
  const maxSteps = services.common.maxToolSteps;
  const key = runtimeKey();
  let entry = get(runtimeAtom);
  if (entry === null || entry.key !== key) {
    entry = {
      key,
      runtime: services.createChatRuntime(config.endpoint, {
        onAssetsChanged: (change) => {
          if (
            get(runtimeAtom)?.runtime === entry?.runtime &&
            conversationEnabled(services.common)
          ) {
            set(savedAssetsAtom, (saved) => {
              const next = new Map(saved);
              if (change.type === 'deleted') next.delete(change.asset.id);
              else next.set(change.assetId, { assetId: change.assetId, revision: change.revision });
              return next;
            });
          }
          // 一覧の取り直しに失敗しても、保存の結果(AIへ返す)は変わらない。一覧はパネルで再読み込みできる
          set(applyAssetChangeAtom, change).catch(() => undefined);
        },
        previewCss: (code) => {
          // 解除ボタンが見えないところでは当てない(パネルを閉じた後も生成は続く)
          const panel = get(panelStateAtom);
          if (!panel.open || panel.tab !== 'chat') return false;
          cssPreview.show('ai', code);
          return true;
        },
      }),
    };
    set(runtimeAtom, entry);
  }
  const id = get(generationIdAtom) + 1;
  const controller = new AbortController();
  set(generationIdAtom, id);
  set(abortControllerAtom, controller);
  set(generationStartedAtAtom, Date.now());

  let completed: ChatState | null = null;
  let runtime: ChatRuntime | null = null;
  try {
    runtime = await entry.runtime;
    if (get(generationIdAtom) !== id) return;
    const state = get(chatStateAtom);
    const outcome = await runtime.run({
      messages: messagesForGeneration(state),
      remainingSteps: remainingSteps(state, maxSteps),
      approvals: state.resumeApprovals,
      abortSignal: controller.signal,
      onStep: (messages) => {
        if (get(generationIdAtom) === id) set(inflightMessagesAtom, messages);
      },
    });
    if (get(generationIdAtom) !== id) return;
    completed = applyGenerateOutcome(state, outcome, maxSteps);
    set(consultationApprovalAtom, null);
    set(chatStateAtom, completed);
  } catch (error) {
    if (get(generationIdAtom) !== id) return;
    if (runtime === null) {
      // 読み込みに失敗した実行部分は、次の送信で作り直す
      set(runtimeAtom, null);
    }
    const aiError = runtime?.classifyError(error) ?? UNKNOWN_ERROR(String(error));
    set(chatStateAtom, (current) =>
      aiError.kind === 'aborted' ? applyAbort(current) : applyGenerateError(current, aiError)
    );
  } finally {
    if (get(generationIdAtom) === id) {
      set(abortControllerAtom, null);
      set(generationStartedAtAtom, null);
      set(inflightMessagesAtom, []);
    }
  }

  // 生成結果を先に確定する。ログ保存中に停止しても承認待ちに戻らず、保存失敗でツールも再実行しない。
  const saved = get(savedAssetsAtom);
  if (completed?.status !== 'idle' || !saved.size || get(generationIdAtom) !== id) return;
  set(savedAssetsAtom, new Map());
  const { messages } = completed;
  const results = await Promise.allSettled(
    Array.from(saved.values(), async (asset) => services.conversations.save(asset, messages))
  );
  set(reloadPanelAtom);
  if (get(generationIdAtom) === id && results.some((result) => result.status === 'rejected')) {
    set(conversationWarningAtom, t('conversation.saveFailed'));
  }
});

export const sendMessageAtom = atom(null, async (get, set, text: string) => {
  const trimmed = text.trim();
  const services = get(servicesAtom);
  if (trimmed === '' || services === null || !canSend(get(chatStateAtom))) return;
  // 画面の表示だけに頼らず、送る前にもチャットの権限を確かめる
  const before = get(chatStateAtom);
  if (!(await services.loadCanChat()) || get(chatStateAtom) !== before) return;
  set(savedAssetsAtom, new Map());
  set(conversationWarningAtom, null);
  set(chatStateAtom, (state) => appendUserMessage(state, trimmed));
  await set(generateAtom);
});

export const decideApprovalAtom = atom(
  null,
  async (get, set, params: { approvalId: string } & ApprovalDecision) => {
    const { approvalId, ...decision } = params;
    if (approvalId === get(consultationApprovalAtom) && !decision.approved) {
      set(newConversationAtom);
      return;
    }
    const maxSteps = get(servicesAtom)?.common.maxToolSteps ?? 0;
    set(chatStateAtom, (state) => decideApproval(state, approvalId, decision, maxSteps));
    // 全ての承認を判断し終えたら、同じ会話で再開する(実行はAI SDKが行う)
    if (get(chatStateAtom).status === 'generating') {
      await set(generateAtom);
    }
  }
);

export const continueChatAtom = atom(null, async (get, set) => {
  set(chatStateAtom, continueAfterStepLimit);
  if (get(chatStateAtom).status === 'generating') await set(generateAtom);
});

export const retryChatAtom = atom(null, async (get, set) => {
  set(chatStateAtom, retryAfterError);
  if (get(chatStateAtom).status === 'generating') await set(generateAtom);
});

/**
 * 生成を止めます
 *
 * 止まるのは待機だけで、送信済みのリクエストは完走し課金される(kintoneのproxyは中断できない)。
 * 後から届いた結果は捨てる
 */
export const stopGenerationAtom = atom(null, (get, set) => {
  get(abortControllerAtom)?.abort(new DOMException('Stopped by the user', 'AbortError'));
  set(generationIdAtom, (id) => id + 1);
  set(abortControllerAtom, null);
  set(generationStartedAtAtom, null);
  set(inflightMessagesAtom, []);
  if (get(chatStateAtom).status === 'generating') {
    set(chatStateAtom, applyAbort);
  }
});

/** 新しい会話にする。システムプロンプト(登録済みのカスタマイズの一覧など)も作り直す */
export const newConversationAtom = atom(null, (_get, set) => {
  set(stopGenerationAtom);
  cssPreview.clear();
  set(runtimeAtom, null);
  set(savedAssetsAtom, new Map());
  set(consultationApprovalAtom, null);
  set(conversationWarningAtom, null);
  set(chatStateAtom, createChatState());
});

// ログの取得中に別の詳細へ移ったり、チャットを始めたりしたら遅れて来た結果を捨てる。
export const consultAssetAtom = atom(null, async (get, set, asset: Asset) => {
  const services = get(servicesAtom);
  const previous = get(chatStateAtom);
  const panel = get(panelStateAtom);
  if (
    !services ||
    previous.status === 'generating' ||
    asset.targetAppId !== services.target.appId ||
    asset.targetSpaceId !== services.target.spaceId ||
    (asset.scope === 'private' &&
      (!asset.ownerCode || asset.ownerCode !== services.loginUserCode)) ||
    !get(chatConfigAtom)?.ok ||
    !(await services.loadCanChat())
  )
    return;
  const history =
    asset.scope === 'private' && conversationEnabled(services.common)
      ? await services.conversations
          .load({ assetId: asset.id, revision: asset.revision })
          .catch(() => null)
      : [];
  if (
    get(chatStateAtom) !== previous ||
    get(panelStateAtom) !== panel ||
    get(selectedAssetIdAtom) !== asset.id
  )
    return;
  const state = createConsultation(asset.id, history ?? [], t('conversation.prompt', asset.id));
  set(newConversationAtom);
  set(chatStateAtom, state);
  set(consultationApprovalAtom, state.pending[0]?.approvalId ?? null);
  if (history === null) set(conversationWarningAtom, t('conversation.loadFailed'));
  set(openPanelAtom, 'chat');
});
