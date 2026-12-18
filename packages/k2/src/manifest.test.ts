import { access, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { copyPluginContents, outputManifest } from './manifest.mjs';

const tempDirs: string[] = [];

async function makeTempDir() {
  const dir = await mkdtemp(join(tmpdir(), 'repo-k2-manifest-test-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

describe('manifest helpers', () => {
  it('src/contents をコピーし config.html を圧縮する', async () => {
    const dir = await makeTempDir();
    const contentsDir = join(dir, 'src', 'contents');
    await mkdir(contentsDir, { recursive: true });
    await writeFile(
      join(contentsDir, 'config.html'),
      `<section id="settings">\n  <!-- comment -->\n  <p>Loading</p>\n</section>\n<style>\n  .a { color: red; }\n</style>\n`,
      'utf8'
    );
    await writeFile(join(contentsDir, 'icon.png'), 'PNG_BYTES', 'utf8');

    await copyPluginContents({ cwd: dir });

    const outDir = join(dir, '.plugin', 'contents');
    const minifiedHtml = await readFile(join(outDir, 'config.html'), 'utf8');
    expect(minifiedHtml).not.toContain('comment');
    expect(minifiedHtml).toContain('<section id="settings">');
    expect(minifiedHtml).toContain('.a{color:red}');
    expect(await readFile(join(outDir, 'icon.png'), 'utf8')).toBe('PNG_BYTES');
  });

  it('src/contents が存在しない場合は空ディレクトリを作らずエラーを投げる', async () => {
    const dir = await makeTempDir();
    await expect(copyPluginContents({ cwd: dir })).rejects.toThrow(
      'Plugin contents directory not found'
    );
    await expect(access(join(dir, 'src', 'contents'))).rejects.toThrow();
  });

  it('config.html が無い場合はエラーを投げる', async () => {
    const dir = await makeTempDir();
    await mkdir(join(dir, 'src', 'contents'), { recursive: true });
    await expect(copyPluginContents({ cwd: dir })).rejects.toThrow('Plugin HTML file not found');
  });

  it('manifest.base と環境別設定を deepmerge して manifest.json を出力する', async () => {
    const dir = await makeTempDir();
    const config = {
      id: 'sample-plugin',
      manifest: {
        base: {
          manifest_version: 1,
          version: '1.0.0',
          type: 'APP',
          name: { en: 'Sample' },
          icon: 'icon.png',
          desktop: { js: ['https://example.com/common.js'] },
        },
        prod: {
          desktop: { js: ['https://example.com/desktop.js'] },
        },
        standalone: {
          desktop: { js: ['desktop.js'] },
        },
      },
    };

    const merged = await outputManifest('prod', { cwd: dir, config });
    expect(merged.desktop.js).toEqual([
      'https://example.com/common.js',
      'https://example.com/desktop.js',
    ]);

    const written = JSON.parse(
      await readFile(join(dir, '.plugin', 'contents', 'manifest.json'), 'utf8')
    );
    expect(written).toEqual(merged);
  });

  it('不正な環境名でエラーを投げる', async () => {
    const dir = await makeTempDir();
    await expect(outputManifest('invalid' as 'prod', { cwd: dir })).rejects.toThrow(
      'Invalid environment'
    );
  });
});
