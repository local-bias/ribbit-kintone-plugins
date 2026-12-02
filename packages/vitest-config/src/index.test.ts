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

  it('happy-dom 指定時は environmentOptions.happyDOM.url を設定する', () => {
    const config = createAppVitestConfig(sampleMetaUrl, { environment: 'happy-dom' });
    expect(config.test?.environment).toBe('happy-dom');
    expect(config.test?.environmentOptions).toEqual({
      happyDOM: {
        url: 'https://example.cybozu.com/k/1/',
      },
    });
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
