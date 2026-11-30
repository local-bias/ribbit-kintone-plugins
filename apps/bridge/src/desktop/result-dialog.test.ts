import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { ResultLog } from './result-dialog';

const { alertMock } = vi.hoisted(() => ({ alertMock: vi.fn() }));

vi.mock('@repo/ui/web-components', () => ({ dialog: { alert: alertMock } }));

const { escapeHtml, showResultDialog, toListHtml } = await import('./result-dialog');

beforeEach(() => {
  alertMock.mockReset().mockResolvedValue({ isConfirmed: true });
});

describe('escapeHtml', () => {
  test.each([
    ['<script>alert(1)</script>', '&lt;script&gt;alert(1)&lt;/script&gt;'],
    ['a & b', 'a &amp; b'],
    ['"quoted"', '&quot;quoted&quot;'],
    ["it's", 'it&#39;s'],
  ])('%s をエスケープする', (input, expected) => {
    expect(escapeHtml(input)).toBe(expected);
  });

  test('アンパサンドを二重にエスケープしない', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  test('エスケープ対象を含まない文字列はそのまま返す', () => {
    expect(escapeHtml('顧客マスタ: 3件を更新しました')).toBe('顧客マスタ: 3件を更新しました');
  });
});

describe('toListHtml', () => {
  test('項目ごとに箇条書きの要素を作る', () => {
    const html = toListHtml(['顧客マスタ: 更新3件', '商品マスタ: 削除1件']);

    expect(html.match(/<li /g)).toHaveLength(2);
    expect(html).toContain('顧客マスタ: 更新3件');
    expect(html).toContain('商品マスタ: 削除1件');
  });

  test('サーバーのエラーメッセージなどに含まれるHTMLをエスケープする', () => {
    const html = toListHtml(['顧客マスタ: <img src=x onerror="alert(1)">']);

    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
  });

  test('複数行の項目も改行を保って表示する', () => {
    expect(toListHtml(['1行目\n2行目'])).toContain('white-space:pre-wrap');
  });
});

describe('showResultDialog', () => {
  test('ログのメッセージをエスケープして表示する', async () => {
    const logs: ResultLog[] = [{ message: '<img onerror="alert(1)">', status: 'error' }];

    await showResultDialog(logs);

    const html = alertMock.mock.calls[0]?.[0].html as string;
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });

  test('ステータスごとに異なるアイコンを表示する', async () => {
    const logs: ResultLog[] = [
      { message: '成功', status: 'success' },
      { message: 'スキップ', status: 'skip' },
      { message: '失敗', status: 'error' },
    ];

    await showResultDialog(logs);

    const html = alertMock.mock.calls[0]?.[0].html as string;
    expect(html).toContain('✓');
    expect(html).toContain('–');
    expect(html).toContain('✗');
  });

  test('ログが空でも表示できる', async () => {
    await expect(showResultDialog([])).resolves.toBeUndefined();
    expect(alertMock).toHaveBeenCalledTimes(1);
  });
});
