import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPluginEventManager } from './event-manager';

type CapturedOptions = {
  errorHandler: (error: unknown, props: { event: { error?: string } }) => { error?: string };
  logPrefix?: string;
  logDisabled?: boolean;
};

let lastOptions: CapturedOptions | null = null;

vi.mock('@konomi-app/kintone-utilities', () => ({
  KintoneEventManager: class MockKintoneEventManager {
    options: CapturedOptions;
    constructor(options: CapturedOptions) {
      this.options = options;
      lastOptions = options;
    }
  },
}));

describe('createPluginEventManager', () => {
  afterEach(() => {
    lastOptions = null;
    vi.restoreAllMocks();
  });

  it('既定設定で logPrefix・logDisabled・errorHandler を構成する', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    createPluginEventManager({ pluginName: 'テストプラグイン', isProd: true });

    expect(lastOptions?.logPrefix).toBe('[テストプラグイン] ');
    expect(lastOptions?.logDisabled).toBe(true);

    const err = new Error('boom');
    const returned = lastOptions?.errorHandler(err, { event: {} });
    expect(returned?.error).toBe('プラグイン「テストプラグイン」の処理内でエラーが発生しました。');
    expect(errorSpy).toHaveBeenCalledWith('エラー', err);
  });

  it('errorMessage / errorLogLabel の遅延関数評価と logPrefix: false をサポートする', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    let lang = 'en';

    createPluginEventManager({
      pluginName: 'Sample',
      isProd: false,
      errorMessage: () => (lang === 'en' ? 'Dynamic EN error' : 'Dynamic JA error'),
      errorLogLabel: () => `label:${lang}`,
      logPrefix: false,
    });

    expect(lastOptions?.logPrefix).toBeUndefined();
    expect(lastOptions?.logDisabled).toBe(false);

    lang = 'ja';
    const returned = lastOptions?.errorHandler('failure', { event: {} });
    expect(returned?.error).toBe('Dynamic JA error');
    expect(errorSpy).toHaveBeenCalledWith('label:ja', 'failure');
  });
});
