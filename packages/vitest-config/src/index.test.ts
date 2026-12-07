import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { configDefaults } from 'vitest/config';
import { createAppVitestConfig } from './index.js';

describe('createAppVitestConfig', () => {
  const sampleMetaUrl = 'file:///workspace/apps/sample/vitest.config.ts';

  it('既定では node 環境・@ エイリアス・共通 kintone-setup を設定する', () => {
    const config = createAppVitestConfig(sampleMetaUrl);
    const alias = config.resolve?.alias as Record<string, string>;

    expect(alias['@']).toBe(fileURLToPath(new URL('./src', sampleMetaUrl)));
    expect(config.test?.environment).toBe('node');
    expect(config.test?.setupFiles).toHaveLength(1);
    expect(String(config.test?.setupFiles?.[0])).toMatch(/kintone-setup\.ts$/);
    expect(config.test?.exclude).toBeUndefined();
  });

  it('happy-dom 指定時および既定でも environmentOptions.happyDOM.url を設定する', () => {
    const defaultConfig = createAppVitestConfig(sampleMetaUrl);
    expect(defaultConfig.test?.environmentOptions).toEqual({
      happyDOM: {
        url: 'https://example.cybozu.com/k/1/',
      },
    });

    const happyDomConfig = createAppVitestConfig(sampleMetaUrl, { environment: 'happy-dom' });
    expect(happyDomConfig.test?.environment).toBe('happy-dom');
    expect(happyDomConfig.test?.environmentOptions).toEqual({
      happyDOM: {
        url: 'https://example.cybozu.com/k/1/',
      },
    });
  });

  it('CI 環境では maxWorkers を 2 に制限し、明示指定や falsy 文字列（false/0）を正しく扱う', () => {
    const prevCi = process.env.CI;
    try {
      process.env.CI = 'true';
      expect(createAppVitestConfig(sampleMetaUrl).test?.maxWorkers).toBe(2);
      expect(createAppVitestConfig(sampleMetaUrl, { maxWorkers: 4 }).test?.maxWorkers).toBe(4);

      process.env.CI = 'false';
      expect(createAppVitestConfig(sampleMetaUrl).test?.maxWorkers).toBeUndefined();

      process.env.CI = '0';
      expect(createAppVitestConfig(sampleMetaUrl).test?.maxWorkers).toBeUndefined();

      delete process.env.CI;
      expect(createAppVitestConfig(sampleMetaUrl).test?.maxWorkers).toBeUndefined();
    } finally {
      if (prevCi === undefined) {
        delete process.env.CI;
      } else {
        process.env.CI = prevCi;
      }
    }
  });

  it('aliases・setupFiles・include・exclude（既定除外を保持してマージ）を正しく反映する', () => {
    const config = createAppVitestConfig(sampleMetaUrl, {
      aliases: {
        '#edition': './src/edition/oss.ts',
      },
      kintoneSetup: false,
      setupFiles: ['./vitest.setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      exclude: ['**/src/extra/**', '**/*.extra.*'],
    });

    const alias = config.resolve?.alias as Record<string, string>;
    expect(alias['#edition']).toBe(fileURLToPath(new URL('./src/edition/oss.ts', sampleMetaUrl)));
    expect(config.test?.setupFiles).toEqual([
      fileURLToPath(new URL('./vitest.setup.ts', sampleMetaUrl)),
    ]);
    expect(config.test?.include).toEqual(['src/**/*.test.{ts,tsx}']);
    expect(config.test?.exclude).toEqual([
      ...configDefaults.exclude,
      '**/src/extra/**',
      '**/*.extra.*',
    ]);
  });
});
