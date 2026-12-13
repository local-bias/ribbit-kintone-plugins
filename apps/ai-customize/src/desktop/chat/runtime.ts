import { createKetch } from '@konomi-app/ketch';
import {
  getApp,
  getFormFields,
  getFormLayout,
  getRecords,
  getViews,
} from '@konomi-app/kintone-utilities';
import { createCustomizeAgent } from '@/lib/ai/agent';
import type { AiDestination } from '@/lib/ai/chat-availability';
import type { GenerateOutcome } from '@/lib/ai/chat-session';
import { modelName } from '@/lib/ai/conversation';
import { inspectDom } from '@/lib/ai/dom-inspector';
import { type AiError, classifyAiError } from '@/lib/ai/errors';
import { buildSystemPrompt } from '@/lib/ai/prompt';
import { createLanguageModel } from '@/lib/ai/provider-factory';
import { createRestrictedProxyFetch } from '@/lib/ai/proxy-fetch';
import { pickRecordValues, toSampleQuery } from '@/lib/ai/record-sample';
import { runAgent } from '@/lib/ai/run';
import { type ChatToolServices, canReadAsset, createReadTools } from '@/lib/ai/tools';
import {
  type AssetChange,
  createWriteTools,
  isRejectedBeforeApproval,
  type WriteToolServices,
} from '@/lib/ai/write-tools';
import { type AssetRecord, toAsset, toNewAssetRecord } from '@/lib/asset-mapper';
import { getPanelFieldCodes } from '@/lib/asset-query';
import { LAUNCHER_ROOT_ID, NOTICE_ROOT_ID } from '@/lib/constants';
import { GUEST_SPACE_ID, isDev, LANGUAGE, LOGIN_USER, PLUGIN_ID } from '@/lib/global';
import { checkJsSyntax } from '@/lib/js-syntax';
import type { AssetScreen } from '@/schema/asset';
import type { LauncherServices } from '../launcher/services';

/**
 * チャットの実行部分(AI SDK・プロバイダー・ツールの実装)
 *
 * `desktop.js`に含めるが(1ファイルで配布する。ADR-47)、評価はチャットで最初に送信したときまで遅らせる。
 * 画面の部品とチャットの状態(`states/chat.ts`)からは型だけを参照する
 *
 * @see docs/07b-ai-providers.md 2章
 */

export type ChatRuntime = {
  run: (params: Omit<Parameters<typeof runAgent>[0], 'agent'>) => Promise<GenerateOutcome>;
  classifyError: (error: unknown) => AiError;
};

/** チャットの実行部分から画面へ伝えること */
export type ChatRuntimeHooks = {
  /** AIが保存・削除した(一覧を取り直し、CSSの適用を付け直す) */
  onAssetsChanged: (change: AssetChange) => void;
  /** AIがCSSのプレビューを求めた。当てたか(チャットが見えていなければ当てない)を返す */
  previewCss: (code: string) => boolean;
};

/**
 * `query_dom`の探索から外す、本プラグインのUI
 *
 * MUIのメニュー・ツールチップ・ダイアログ・通知はbody直下へ描かれるため、それらも外す
 */
const excludedRootSelector = [
  `#${LAUNCHER_ROOT_ID}`,
  `#${NOTICE_ROOT_ID}`,
  '.MuiPopover-root',
  '.MuiPopper-root',
  '.MuiDialog-root',
  '.MuiModal-root',
  '.notistack-SnackbarContainer',
].join(', ');

/** `get_app_context`で渡すアプリの説明の上限(HTMLのタグを除いた文字数) */
const MAX_APP_DESCRIPTION = 500;

const toPlainText = (html: string, max: number): string => {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

const loadAssetById = async (common: LauncherServices['common'], id: string) => {
  try {
    if (!/^[1-9]\d*$/.test(id)) return null;
    const { records } = await getRecords({
      app: common.assetAppId,
      query: `$id = ${id} limit 1`,
      fields: getPanelFieldCodes(common, ''),
      guestSpaceId: common.assetAppSpaceId || undefined,
      debug: isDev,
    });
    if (!records[0]) return null;
    const result = toAsset(records[0] as unknown as AssetRecord, common);
    return result.ok ? result.asset : null;
  } catch {
    return null;
  }
};

const createWriteServices = (
  services: LauncherServices,
  hooks: ChatRuntimeHooks
): WriteToolServices => {
  const { common, target } = services;
  return {
    target,
    loginUserCode: services.loginUserCode,
    origin: location.origin,
    mapped: {
      externalUrls: common.externalUrlsFieldCode !== '',
      description: common.descriptionFieldCode !== '',
      screens: common.screensFieldCode !== '',
      order: common.orderFieldCode !== '',
    },
    checkJsSyntax,
    loadAsset: (id) => loadAssetById(common, id),
    loadAccess: async (id) => (await services.loadAccess([id])).get(id) ?? null,
    canPublish: () => services.loadCanPublish(),
    countAssets: async () => (await services.loadPanel()).assets.length,
    createAsset: async (values) => {
      let record: ReturnType<typeof toNewAssetRecord>;
      try {
        // 対象座標はツールの引数にせず、いま開いているアプリで固定する。所有者は作成者フィールド(作った人)
        record = toNewAssetRecord(
          { ...values, targetAppId: target.appId, targetSpaceId: target.spaceId },
          common
        );
      } catch (error) {
        return { status: 'error', message: String(error) };
      }
      // 監査用に、生成したモデルを残す
      const withModel =
        common.modelFieldCode === ''
          ? record
          : {
              ...record,
              [common.modelFieldCode]: { value: `${common.providerType}:${modelName(common)}` },
            };
      return services.addAsset(withModel);
    },
    updateAsset: (asset, patch) => services.updateAsset(asset, patch),
    deleteAsset: (asset) => services.deleteAsset(asset),
    previewCss: hooks.previewCss,
    recordUrl: (id) => `${location.origin}${services.recordPath(id)}`,
    onChanged: hooks.onAssetsChanged,
  };
};

const createToolServices = (params: {
  services: LauncherServices;
  screen: AssetScreen;
  recordId: string | null;
  appName: string;
  appDescription: string;
}): ChatToolServices => {
  const { services, screen, recordId } = params;
  const { common, target } = services;
  const app = target.appId;
  const guestSpaceId = GUEST_SPACE_ID;

  return {
    target,
    loginUserCode: services.loginUserCode,
    appContext: async () => ({
      appId: app,
      appName: params.appName,
      appDescription: toPlainText(params.appDescription, MAX_APP_DESCRIPTION),
      screen,
      recordId,
      language: LANGUAGE ?? 'ja',
      isGuestSpace: guestSpaceId !== undefined,
      loginUser: { code: LOGIN_USER.code, name: LOGIN_USER.name },
    }),
    getFormFields: async () =>
      (await getFormFields({ app, guestSpaceId, preview: false, debug: isDev })).properties,
    getFormLayout: async () =>
      (await getFormLayout({ app, guestSpaceId, preview: false, debug: isDev })).layout,
    getViews: async () =>
      (await getViews({ app, guestSpaceId, preview: false, debug: isDev })).views,
    queryDom: (input) =>
      inspectDom({
        root: document as unknown as Parameters<typeof inspectDom>[0]['root'],
        excludedRootSelector,
        getComputedStyle: (element) => window.getComputedStyle(element as unknown as Element),
        ...input,
      }),
    getRecordSample: async ({ fields, limit }) => {
      // 表示中・入力中のレコードは画面から読む(保存前の値を含む)。一覧は表示中の絞り込み条件で先頭から
      if (screen !== 'index') {
        const current = kintone.app.record.get();
        return pickRecordValues(current === null ? [] : [current.record], fields, 1);
      }
      // 利用者が見ている一覧と同じ絞り込み・並び順で、先頭から
      const { records } = await getRecords({
        app,
        guestSpaceId,
        fields,
        query: toSampleQuery(kintone.app.getQuery() ?? '', limit),
        debug: isDev,
      });
      return pickRecordValues(records as Parameters<typeof pickRecordValues>[0], fields, limit);
    },
    listAssets: async () => (await services.loadPanel()).assets,
    loadAsset: (id) => loadAssetById(common, id),
  };
};

export const createChatRuntime = async (params: {
  services: LauncherServices;
  endpoint: AiDestination;
  screen: AssetScreen;
  recordId: string | null;
  hooks: ChatRuntimeHooks;
}): Promise<ChatRuntime> => {
  const { services, endpoint, screen, recordId, hooks } = params;
  const { common, target } = services;

  // 認証ヘッダーを含むため、ketchのデバッグ出力は開発時も使わない
  const fetch =
    'url' in endpoint
      ? createRestrictedProxyFetch({
          endpoint,
          proxyFetch: createKetch({ pluginId: PLUGIN_ID, debug: false }),
        })
      : null;
  const model = await createLanguageModel(common, fetch);

  const [appInfo, panel] = await Promise.all([
    getApp({ id: target.appId, guestSpaceId: GUEST_SPACE_ID, debug: isDev }).catch(() => null),
    services.loadPanel().catch(() => null),
  ]);
  const toolServices = createToolServices({
    services,
    screen,
    recordId,
    appName: appInfo?.name ?? '',
    appDescription: appInfo?.description ?? '',
  });
  const writeServices = createWriteServices(services, hooks);
  const agent = createCustomizeAgent({
    model,
    instructions: buildSystemPrompt({
      app: { id: target.appId, name: appInfo?.name ?? '', guestSpaceId: GUEST_SPACE_ID ?? null },
      screen,
      recordId,
      language: LANGUAGE ?? 'ja',
      loginUser: { code: LOGIN_USER.code, name: LOGIN_USER.name },
      assets: (panel?.assets ?? [])
        .filter(({ asset }) => canReadAsset(asset, target, services.loginUserCode))
        .map(({ asset }) => ({
          id: asset.id,
          title: asset.title,
          kind: asset.kind,
          scope: asset.scope,
          enabled: asset.enabled,
        })),
      tools: { recordSample: common.sendsRecordToAi, write: true },
      additionalInstructions: common.additionalSystemPrompt,
    }),
    tools: {
      ...createReadTools(toolServices, { recordSample: common.sendsRecordToAi }),
      ...createWriteTools(writeServices),
    },
    maxOutputTokens: common.maxOutputTokens,
    temperature: common.temperature,
    rejectsWriteBeforeApproval: (input) => isRejectedBeforeApproval(input, writeServices),
  });

  return {
    run: (runParams) => runAgent({ agent, ...runParams }),
    classifyError: classifyAiError,
  };
};
