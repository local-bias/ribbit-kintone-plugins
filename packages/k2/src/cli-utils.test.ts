import { homedir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { expandHome, resolvePath } from './cli-utils.mjs';

describe('cli-utils', () => {
  it('先頭のチルダをホームディレクトリへ展開する', () => {
    expect(expandHome('~')).toBe(homedir());
    expect(expandHome('~/.config/kintone-plugin-cert')).toBe(
      join(homedir(), '.config/kintone-plugin-cert')
    );
    expect(expandHome('./relative/path')).toBe('./relative/path');
  });

  it('resolvePath はチルダ展開後に絶対パスへ解決する', () => {
    expect(resolvePath('~/.config/kintone-plugin-cert')).toBe(
      join(homedir(), '.config/kintone-plugin-cert')
    );
    expect(resolvePath('sub/dir', '/tmp/work')).toBe('/tmp/work/sub/dir');
  });
});
