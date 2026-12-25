import { atom, createStore } from 'jotai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OPENAI_MODELS, OPENROUTER_ENDPOINT_MODELS } from '@/lib/constants';

const mockProviderTypeAtom = atom<'openai' | 'openrouter'>('openai');

vi.mock('@/lib/global', () => ({
  PLUGIN_ID: 'test-plugin-id',
  GUEST_SPACE_ID: undefined,
  ENV: 'production',
  isProd: true,
  isDev: false,
  LANGUAGE: 'ja',
}));

vi.mock('./plugin', () => ({
  providerTypeAtom: mockProviderTypeAtom,
}));

describe('ai-chat config ai atoms', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('kintone.plugin.app.proxy が無い環境でモジュールを import しても例外を投げない', async () => {
    vi.stubGlobal('kintone', undefined);
    const mod = await import('./ai');
    const browserMod = await import('@/lib/browser');
    expect(mod.openrouterListAvailableModelsAtom).toBeDefined();
    expect(typeof browserMod.ketch).toBe('function');
  });

  it('providerType が openai の場合は kintone.proxy を呼ばずに OPENAI_MODELS を返す', async () => {
    const proxy = vi.fn();
    vi.stubGlobal('kintone', { proxy });

    const { selectableModelsAtom } = await import('./ai');
    const store = createStore();
    store.set(mockProviderTypeAtom, 'openai');

    const models = await store.get(selectableModelsAtom);
    expect(models).toEqual(OPENAI_MODELS);
    expect(proxy).not.toHaveBeenCalled();
  });

  it('providerType が openrouter の場合は kintone.proxy 経由で改行ヘッダー込み応答をパースできる', async () => {
    const payload = {
      data: [
        {
          id: 'openai/gpt-4o-mini',
          canonical_slug: 'openai/gpt-4o-mini',
          hugging_face_id: null,
          name: 'GPT-4o mini',
          created: 1700000000,
          description: 'test model',
          context_length: 128000,
          architecture: {
            modality: 'text->text',
            input_modalities: ['text'],
            output_modalities: ['text'],
            tokenizer: 'GPT',
            instruct_type: null,
          },
          pricing: {
            prompt: '0',
            completion: '0',
            request: '0',
            image: '0',
            web_search: '0',
            internal_reasoning: '0',
          },
          top_provider: {
            context_length: 128000,
            max_completion_tokens: 16384,
            is_moderated: false,
          },
          per_request_limits: null,
          supported_parameters: [],
        },
      ],
    };
    const proxy = vi.fn(async () => [
      JSON.stringify(payload),
      200,
      {
        'content-type': 'application/json',
        'set-cookie': 'a=1; Path=/\nb=2; Path=/',
      },
    ]);
    vi.stubGlobal('kintone', { proxy });

    const { selectableModelsAtom } = await import('./ai');
    const store = createStore();
    store.set(mockProviderTypeAtom, 'openrouter');

    const models = await store.get(selectableModelsAtom);
    expect(models).toEqual(['openai/gpt-4o-mini']);
    expect(proxy).toHaveBeenCalledWith(OPENROUTER_ENDPOINT_MODELS, 'GET', {}, {});
  });

  it('kintone.proxy 未提供時や非 Error reject 時は明示的なエラーメッセージを返す', async () => {
    vi.stubGlobal('kintone', {});
    const { openrouterListAvailableModelsAtom } = await import('./ai');
    const store1 = createStore();
    await expect(store1.get(openrouterListAvailableModelsAtom)).rejects.toThrow(
      /kintone\.proxy が利用できません/
    );

    vi.stubGlobal('kintone', {
      proxy: vi.fn(async () => {
        throw 'proxy error';
      }),
    });
    const store2 = createStore();
    await expect(store2.get(openrouterListAvailableModelsAtom)).rejects.toThrow(
      /OpenRouter モデル一覧の取得に失敗しました: proxy error/
    );
  });
});
