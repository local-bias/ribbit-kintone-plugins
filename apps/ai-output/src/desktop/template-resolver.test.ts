import { getAllRecords } from '@konomi-app/kintone-utilities';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveExternalPlaceholders, resolveLocalPlaceholders } from './template-resolver';

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@konomi-app/kintone-utilities')>()),
  getAllRecords: vi.fn(),
}));

describe('ai-output template-resolver', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('resolveLocalPlaceholders は field / record / today / now / login_user を置換する', () => {
    vi.useFakeTimers();
    const fixedNow = new Date('2026-06-15T03:04:05.000Z');
    vi.setSystemTime(fixedNow);

    const expectedToday = `${fixedNow.getFullYear()}-${String(fixedNow.getMonth() + 1).padStart(2, '0')}-${String(fixedNow.getDate()).padStart(2, '0')}`;

    const record = {
      title: { type: 'SINGLE_LINE_TEXT', value: '提案書' },
      amount: { type: 'NUMBER', value: '1200' },
    };
    const user = { name: '山田太郎', code: 'yamada', email: 'yamada@example.com' };

    const template =
      '件名={{field:title}} / 欠損={{field:missing}} / 今日={{today}} / 今={{now}} / 担当={{login_user}} / 全文={{record}}';
    const resolved = resolveLocalPlaceholders(template, record, user);

    expect(resolved).toContain('件名=提案書');
    expect(resolved).toContain('欠損=[不明なフィールド: missing]');
    expect(resolved).toContain(`今日=${expectedToday}`);
    expect(resolved).toContain('今=2026-06-15T03:04:05');
    expect(resolved).toContain(JSON.stringify(user));
    expect(resolved).toContain(JSON.stringify(record));
  });

  it('resolveExternalPlaceholders は外部アプリ取得結果を maxRecords で制限し、fields 省略にも対応する', async () => {
    expect(await resolveExternalPlaceholders('外部参照なし', 10)).toBe('外部参照なし');
    expect(getAllRecords).not.toHaveBeenCalled();

    vi.mocked(getAllRecords).mockResolvedValueOnce([
      { $id: { type: '__ID__', value: '1' } },
      { $id: { type: '__ID__', value: '2' } },
      { $id: { type: '__ID__', value: '3' } },
    ]);

    const resolved = await resolveExternalPlaceholders(
      '参照: {{app:42:query:status = "有効":fields:title, status}}',
      2
    );

    expect(getAllRecords).toHaveBeenCalledWith(
      expect.objectContaining({
        app: '42',
        query: 'status = "有効"',
        fields: ['title', 'status'],
      })
    );
    expect(resolved).toBe(
      `参照: ${JSON.stringify([{ $id: { type: '__ID__', value: '1' } }, { $id: { type: '__ID__', value: '2' } }])}`
    );

    vi.mocked(getAllRecords).mockResolvedValueOnce([{ $id: { type: '__ID__', value: '9' } }]);
    const resolvedWithoutFields = await resolveExternalPlaceholders(
      '全件: {{app:42:query:status = "有効"}}',
      5
    );
    const secondCallArg = vi.mocked(getAllRecords).mock.calls[1]?.[0];
    expect(secondCallArg).toMatchObject({ app: '42', query: 'status = "有効"' });
    expect(secondCallArg?.fields).toBeUndefined();
    expect(resolvedWithoutFields).toBe(
      `全件: ${JSON.stringify([{ $id: { type: '__ID__', value: '9' } }])}`
    );
  });
});
