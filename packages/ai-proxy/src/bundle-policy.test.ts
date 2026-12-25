import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';

const listSources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return listSources(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });

describe('ai-proxy 配布方針', () => {
  test('動的 import は全て webpackMode: "eager" を指定している', () => {
    const offenders = listSources(join(__dirname)).flatMap((path) =>
      [
        ...readFileSync(path, 'utf8').matchAll(
          /\bimport\(\s*(?!\/\*\s*webpackMode:\s*"eager"\s*\*\/)['"`]/g
        ),
      ].map(() => path)
    );
    expect(offenders).toEqual([]);
  });
});
