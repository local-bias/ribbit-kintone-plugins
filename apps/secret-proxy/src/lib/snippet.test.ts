import { describe, expect, it } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';
import { buildUsageSnippet } from './snippet';

describe('buildUsageSnippet', () => {
  it('POST プロファイル（秘匿パラメータなし）向けの request / fetch サンプルを生成しシークレットを含めない', () => {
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

  it('POST/PUT で秘匿パラメータがある場合は fetch() ではなくオブジェクト指定の request() / proxy() サンプルを生成する', () => {
    const condition: PluginCondition = {
      id: 'c-secret-data',
      profileKey: 'weather',
      memo: 'Weather',
      enabled: true,
      urlPrefix: 'https://api.weather.example.com/v1',
      methods: ['POST'],
      secretHeaderNames: [],
      secretDataKeys: ['api_key'],
    };

    const snippet = buildUsageSnippet(condition);
    expect(snippet).toContain('window.ribbitSecretProxy.request("weather"');
    expect(snippet).toContain("body: { message: 'hello' }");
    expect(snippet).toContain('window.ribbitSecretProxy.proxy(');
    expect(snippet).not.toContain('window.ribbitSecretProxy.fetch(');
    expect(snippet).not.toContain('JSON.stringify');

    // 保存前の編集中ドラフトでも options.hasSecretData で切り替えられる
    const draftSnippet = buildUsageSnippet(
      { ...condition, secretDataKeys: [] },
      { hasSecretData: true }
    );
    expect(draftSnippet).toContain('window.ribbitSecretProxy.proxy(');
    expect(draftSnippet).not.toContain('window.ribbitSecretProxy.fetch(');
  });

  it('GET で秘匿パラメータがある場合は従来通り fetch() サンプルも生成する', () => {
    const condition: PluginCondition = {
      id: 'c-get-secret-data',
      profileKey: 'weather-get',
      memo: '',
      enabled: true,
      urlPrefix: 'https://api.weather.example.com/v1',
      methods: ['GET'],
      secretHeaderNames: [],
      secretDataKeys: ['api_key'],
    };

    const snippet = buildUsageSnippet(condition);
    expect(snippet).toContain('window.ribbitSecretProxy.request("weather-get"');
    expect(snippet).toContain(
      'window.ribbitSecretProxy.fetch("https://api.weather.example.com/v1"'
    );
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
