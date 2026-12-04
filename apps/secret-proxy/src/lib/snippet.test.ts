import { describe, expect, it } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildUsageSnippet } from './snippet';

describe('buildUsageSnippet', () => {
  it('POST プロファイル向けの request / fetch サンプルを生成しシークレットを含めない', () => {
    const condition: PluginCondition = {
      id: 'c1',
      profileKey: 'openai',
      memo: 'OpenAI',
      enabled: true,
      urlPrefix: 'https://api.openai.com/v1',
      methods: ['POST'],
      secretHeaderNames: ['Authorization'],
      secretDataKeys: [],
    };

    const snippet = buildUsageSnippet(condition);
    expect(snippet).toContain('window.ribbitSecretProxy.request("openai"');
    expect(snippet).toContain('method: "POST"');
    expect(snippet).toContain('window.ribbitSecretProxy.fetch("https://api.openai.com/v1"');
    expect(snippet).toContain('JSON.stringify');
  });

  it('未入力条件やシングルクォート含有 URL でも構文エラーにならない文字列リテラルを生成する', () => {
    const condition: PluginCondition = {
      id: 'c2',
      profileKey: "my'api",
      memo: '',
      enabled: true,
      urlPrefix: "https://api.example.com/v1/o'reilly",
      methods: ['GET'],
      secretHeaderNames: [],
      secretDataKeys: [],
    };

    const snippet = buildUsageSnippet(condition);
    expect(snippet).toContain('window.ribbitSecretProxy.request("my\'api"');
    expect(snippet).toContain(
      'window.ribbitSecretProxy.fetch("https://api.example.com/v1/o\'reilly"'
    );
  });
});
