import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveEditionConfig } from './rsbuild.mjs';

const tempDirs: string[] = [];

function makeTempDir() {
  const dir = mkdtempSync(join(tmpdir(), 'k2-rsbuild-'));
  tempDirs.push(dir);
  return dir;
}

beforeEach(() => {
  vi.stubEnv('PLUGIN_EDITION', '');
});

afterEach(() => {
  vi.unstubAllEnvs();
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('resolveEditionConfig', () => {
  it('src/edition が無いアプリでは null を返す', () => {
    const dir = makeTempDir();
    expect(resolveEditionConfig(dir, 'oss')).toBeNull();
  });

  it('PLUGIN_EDITION=oss で #edition* を oss.ts 側へ切り替える', () => {
    const dir = makeTempDir();
    const editionDir = join(dir, 'src', 'edition');
    mkdirSync(editionDir, { recursive: true });
    writeFileSync(join(editionDir, 'oss.ts'), '');
    writeFileSync(join(editionDir, 'plus.ts'), '');
    writeFileSync(join(editionDir, 'desktop-oss.ts'), '');
    writeFileSync(join(editionDir, 'desktop-plus.ts'), '');

    const oss = resolveEditionConfig(dir, 'oss');
    expect(oss?.edition).toBe('oss');
    expect(oss?.resolve.alias).toEqual({
      '@': join(dir, 'src'),
      '#edition': join(editionDir, 'oss.ts'),
      '#edition-desktop': join(editionDir, 'desktop-oss.ts'),
    });
    expect(oss?.define['process.env.PLUGIN_EDITION']).toBe('"oss"');

    const plus = resolveEditionConfig(dir, undefined);
    expect(plus?.edition).toBe('plus');
    expect(plus?.resolve.alias).toEqual({
      '@': join(dir, 'src'),
      '#edition': join(editionDir, 'plus.ts'),
      '#edition-desktop': join(editionDir, 'desktop-plus.ts'),
    });
    expect(plus?.define['process.env.PLUGIN_EDITION']).toBe('"plus"');
  });

  it('環境変数 PLUGIN_EDITION の値を引数省略時に引き継ぐ', () => {
    const dir = makeTempDir();
    const editionDir = join(dir, 'src', 'edition');
    mkdirSync(editionDir, { recursive: true });
    writeFileSync(join(editionDir, 'oss.ts'), '');
    writeFileSync(join(editionDir, 'plus.ts'), '');

    vi.stubEnv('PLUGIN_EDITION', 'oss');
    expect(resolveEditionConfig(dir)?.edition).toBe('oss');

    vi.stubEnv('PLUGIN_EDITION', 'plus');
    expect(resolveEditionConfig(dir)?.edition).toBe('plus');
  });

  it('oss.ts のみ存在する OSS スナップショットでは PLUGIN_EDITION 未指定でも oss を選ぶ', () => {
    const dir = makeTempDir();
    const editionDir = join(dir, 'src', 'edition');
    mkdirSync(editionDir, { recursive: true });
    writeFileSync(join(editionDir, 'oss.ts'), '');
    writeFileSync(join(editionDir, 'desktop-oss.ts'), '');

    const resolved = resolveEditionConfig(dir, undefined);
    expect(resolved?.edition).toBe('oss');
    expect(resolved?.resolve.alias).toEqual({
      '@': join(dir, 'src'),
      '#edition': join(editionDir, 'oss.ts'),
      '#edition-desktop': join(editionDir, 'desktop-oss.ts'),
    });
    expect(resolved?.define['process.env.PLUGIN_EDITION']).toBe('"oss"');
  });

  it('oss.ts のみの状態で PLUGIN_EDITION=plus を指定すると明示エラーになる', () => {
    const dir = makeTempDir();
    const editionDir = join(dir, 'src', 'edition');
    mkdirSync(editionDir, { recursive: true });
    writeFileSync(join(editionDir, 'oss.ts'), '');

    expect(() => resolveEditionConfig(dir, 'plus')).toThrow(
      /Plus 用エディションファイルが見つかりません/
    );
  });
});
