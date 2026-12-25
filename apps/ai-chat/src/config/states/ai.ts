import { buildResponseFromKintoneProxy } from '@repo/ai-proxy/proxy-fetch';
import { atom } from 'jotai';
import { eagerAtom } from 'jotai-eager';
import { OPENAI_MODELS, OPENROUTER_ENDPOINT_MODELS } from '@/lib/constants';
import { isDev } from '@/lib/global';
import { OpenrouterAvailableModelsResponseSchema } from '@/schema/ai';
import { providerTypeAtom } from './plugin';

const OPENROUTER_MODELS_TIMEOUT_MS = 30_000;

export const openrouterListAvailableModelsAtom = atom(async () => {
  // 設定画面では kintone.plugin.app.proxy が利用できないため、認証不要の公開モデル一覧取得は kintone.proxy を遅延呼び出しする。
  // Cloudflare 経由の改行連結 Set-Cookie 等による new Response() TypeError を防ぐため buildResponseFromKintoneProxy で変換する。
  const kintoneProxy = (globalThis as { kintone?: { proxy?: typeof kintone.proxy } }).kintone
    ?.proxy;
  if (typeof kintoneProxy !== 'function') {
    throw new Error('OpenRouter モデル一覧の取得に必要な kintone.proxy が利用できません');
  }

  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timerId = setTimeout(
      () => reject(new Error('OpenRouter モデル一覧の取得がタイムアウトしました')),
      OPENROUTER_MODELS_TIMEOUT_MS
    );
  });
  let rawResult: unknown;
  try {
    rawResult = await Promise.race([
      kintoneProxy(OPENROUTER_ENDPOINT_MODELS, 'GET', {}, {}),
      timeout,
    ]);
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(`OpenRouter モデル一覧の取得に失敗しました: ${String(error)}`);
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
  const response = buildResponseFromKintoneProxy(rawResult);

  if (!response.ok) {
    throw new Error('Failed to fetch models');
  }
  const data = await response.json();

  if (isDev) {
    console.log('openrouterListAvailableModelsAtom', data);
  }

  const parsed = OpenrouterAvailableModelsResponseSchema.safeParse(data);

  if (!parsed.success) {
    throw new Error(parsed.error.message);
  }
  const { data: parsedData } = parsed;

  return parsedData.data;
});

export const supportedOpenrouterModelsAtom = eagerAtom((get) => {
  const models = get(openrouterListAvailableModelsAtom);
  return models.filter((model) => {
    if (!model.architecture.output_modalities.includes('text')) {
      return false;
    }
    if (!model.architecture.input_modalities.includes('text')) {
      return false;
    }
    return true;
  });
});

export const priceFreeOpenrouterModelsAtom = eagerAtom((get) => {
  const models = get(supportedOpenrouterModelsAtom);
  return models.filter((model) => {
    return model.pricing.completion === '0' && model.pricing.prompt === '0';
  });
});

export const selectableModelsAtom = atom(async (get) => {
  const providerType = get(providerTypeAtom);

  if (providerType === 'openai') {
    return OPENAI_MODELS;
  }

  const openrouterModels = await get(supportedOpenrouterModelsAtom);

  return openrouterModels.map((model) => model.id);
});
