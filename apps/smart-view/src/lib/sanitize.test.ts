// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from 'vitest';

/*
 * happy-dom 上では DOMPurify が要素・属性を正しく除去できない(isSupported は true になるが、
 * 結果が無害化されない)ため、DOMPurify 自体の挙動ではなく、このモジュールの責務
 * (DOMPurify への設定の受け渡し・リンクへの rel 付与・結果の再利用)をモックで検証する
 */
const { sanitize, addHook } = vi.hoisted(() => ({
  sanitize: vi.fn((html: string, _config?: Record<string, unknown>) => `sanitized:${html}`),
  addHook: vi.fn(),
}));

vi.mock('dompurify', () => ({
  default: vi.fn(() => ({ sanitize, addHook })),
}));

const loadModule = async () => {
  vi.resetModules();
  return import('./sanitize');
};

describe('sanitizeRichText', () => {
  beforeEach(() => {
    sanitize.mockClear();
    addHook.mockClear();
  });

  test('DOMPurify で無害化した結果を返し、画面の偽装に使える要素は許可しない', async () => {
    const { sanitizeRichText } = await loadModule();

    expect(sanitizeRichText('<b>a</b>')).toBe('sanitized:<b>a</b>');
    const [, config] = sanitize.mock.calls[0] ?? [];
    expect(config).toMatchObject({
      USE_PROFILES: { html: true },
      ADD_ATTR: ['target'],
      FORBID_ATTR: ['formaction'],
    });
    expect(config?.FORBID_TAGS).toEqual(
      expect.arrayContaining(['style', 'form', 'input', 'button', 'textarea', 'select', 'dialog'])
    );
  });

  test('同じ値は再度無害化せず、前回の結果を再利用する', async () => {
    const { sanitizeRichText } = await loadModule();

    sanitizeRichText('<b>a</b>');
    sanitizeRichText('<b>a</b>');
    sanitizeRichText('<b>b</b>');

    expect(sanitize).toHaveBeenCalledTimes(2);
  });

  const getHook = async () => {
    const { sanitizeRichText } = await loadModule();
    sanitizeRichText('<a>a</a>');
    const [hookName, hook] = addHook.mock.calls[0] ?? [];
    expect(hookName).toBe('afterSanitizeAttributes');
    return hook as (node: Element) => void;
  };

  test('別のウィンドウで開くリンクにのみ rel="noopener noreferrer" を付与する', async () => {
    const hook = await getHook();
    const blankLink = document.createElement('a');
    blankLink.setAttribute('target', '_BLANK');
    const namedLink = document.createElement('a');
    namedLink.setAttribute('target', 'other-window');
    const sameTabLink = document.createElement('a');

    hook(blankLink);
    hook(namedLink);
    hook(sameTabLink);

    expect(blankLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(namedLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(sameTabLink.hasAttribute('rel')).toBe(false);
  });

  test('要素を浮かせる配置だけを取り除き、他の書式は保持する', async () => {
    const hook = await getHook();
    const overlay = document.createElement('div');
    overlay.setAttribute('style', 'position: fixed; color: red;');
    const positionOnly = document.createElement('div');
    positionOnly.setAttribute('style', 'position: absolute;');
    const formatted = document.createElement('span');
    formatted.setAttribute('style', 'color: red;');

    // SVG 要素も style を持つため、HTML 要素と同様に取り除く(SVG 自体はプロファイルで除去される想定だが念のため)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('style', 'position: fixed;');

    hook(overlay);
    hook(positionOnly);
    hook(formatted);
    hook(svg);

    expect(overlay.style.position).toBe('');
    expect(overlay.style.color).toBe('red');
    expect(positionOnly.hasAttribute('style')).toBe(false);
    expect(formatted.getAttribute('style')).toBe('color: red;');
    expect(svg.hasAttribute('style')).toBe(false);
  });
});
