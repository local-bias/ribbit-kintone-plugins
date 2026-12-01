import type { kintoneAPI } from '@konomi-app/kintone-utilities';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { PluginCondition } from '@/schema/plugin-config';

const { getFormFieldsMock } = vi.hoisted(() => ({ getFormFieldsMock: vi.fn() }));

vi.mock('@konomi-app/kintone-utilities', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@konomi-app/kintone-utilities')>();
  return { ...actual, getFormFields: getFormFieldsMock };
});

const { applyError } = await import('./common');

const PROPERTIES = {
  コピー先: { type: 'SINGLE_LINE_TEXT', code: 'コピー先', label: 'コピー先フィールド' },
  テーブル: {
    type: 'SUBTABLE',
    code: 'テーブル',
    label: 'テーブル',
    fields: {
      表内コピー先: { type: 'SINGLE_LINE_TEXT', code: '表内コピー先', label: '表内コピー先' },
    },
  },
} as unknown as kintoneAPI.FieldProperties;

const singleCondition = {
  id: 'condition-1',
  type: 'single',
  dstField: 'コピー先',
} as unknown as PluginCondition;

const subtableCondition = {
  id: 'condition-2',
  type: 'subtable',
  dstSubtableFieldCode: 'テーブル',
  dstInsubtableFieldCode: '表内コピー先',
} as unknown as PluginCondition;

const createEvent = (record: kintoneAPI.RecordData) =>
  ({ record }) as unknown as kintoneAPI.js.Event;

beforeEach(() => {
  getFormFieldsMock.mockReset();
  getFormFieldsMock.mockResolvedValue({ properties: PROPERTIES });
});

describe('applyError', () => {
  test('対象フィールドが存在する場合、フィールドとイベントの両方にエラーを設定する', async () => {
    const event = createEvent({
      コピー先: { type: 'SINGLE_LINE_TEXT', value: 'あ"い"う' },
    } as unknown as kintoneAPI.RecordData);

    await applyError({
      condition: singleCondition,
      event,
      error: new Error('入力された値に一致するレコードが見つかりませんでした'),
    });

    expect((event.record.コピー先 as any).error).toBe(
      '入力された値に一致するレコードが見つかりませんでした'
    );
    expect(event.error).toBe(
      'コピー先フィールドのルックアップを実行しましたが、入力された値に一致するレコードが見つかりませんでした'
    );
  });

  test('文字列のエラーもフィールドとイベントに設定する', async () => {
    const event = createEvent({
      コピー先: { type: 'SINGLE_LINE_TEXT', value: 'x' },
    } as unknown as kintoneAPI.RecordData);

    await applyError({ condition: singleCondition, event, error: 'クエリーが不正です' });

    expect((event.record.コピー先 as any).error).toBe('クエリーが不正です');
    expect(event.error).toContain('クエリーが不正です');
  });

  test('対象フィールドがレコードに存在しなくても、例外を投げずにevent.errorへ原因を通知する', async () => {
    const event = createEvent({} as kintoneAPI.RecordData);

    await expect(
      applyError({
        condition: singleCondition,
        event,
        error: new Error('入力された値に一致するレコードが見つかりませんでした'),
      })
    ).resolves.toBeUndefined();

    expect(event.error).toContain('入力された値に一致するレコードが見つかりませんでした');
  });

  test('サブテーブルモードで行番号が特定できない場合も、例外を投げずにevent.errorへ原因を通知する', async () => {
    const event = createEvent({
      テーブル: { type: 'SUBTABLE', value: [] },
    } as unknown as kintoneAPI.RecordData);

    await expect(
      applyError({
        condition: subtableCondition,
        event,
        error: new Error('サブテーブルの取得に失敗しました'),
      })
    ).resolves.toBeUndefined();

    expect(event.error).toContain('サブテーブルの取得に失敗しました');
  });

  test('サブテーブルの対象行が存在する場合、行内フィールドにエラーを設定する', async () => {
    const event = createEvent({
      テーブル: {
        type: 'SUBTABLE',
        value: [{ id: '1', value: { 表内コピー先: { type: 'SINGLE_LINE_TEXT', value: 'x' } } }],
      },
    } as unknown as kintoneAPI.RecordData);

    await applyError({
      condition: subtableCondition,
      event,
      error: new Error('レコードが見つかりません'),
      rowIndex: 0,
    });

    const subtable = event.record.テーブル as kintoneAPI.field.Subtable;
    expect((subtable.value[0]!.value.表内コピー先 as any).error).toBe('レコードが見つかりません');
    expect(event.error).toBe(
      '表内コピー先のルックアップを実行しましたが、レコードが見つかりません'
    );
  });

  test('フィールド情報の取得に失敗しても、例外を投げずにevent.errorへ原因を通知する', async () => {
    // フィールド情報はatomにキャッシュされるため、モジュールを再読み込みして未取得の状態から検証する
    vi.resetModules();
    getFormFieldsMock.mockRejectedValue(new Error('ネットワークエラー'));
    const { applyError: isolatedApplyError } = await import('./common');

    const event = createEvent({
      コピー先: { type: 'SINGLE_LINE_TEXT', value: 'x' },
    } as unknown as kintoneAPI.RecordData);

    await expect(
      isolatedApplyError({
        condition: singleCondition,
        event,
        error: new Error('入力された値に一致するレコードが見つかりませんでした'),
      })
    ).resolves.toBeUndefined();

    expect((event.record.コピー先 as any).error).toBe(
      '入力された値に一致するレコードが見つかりませんでした'
    );
    // フィールドの表示名は解決できないため、フィールドコードで代替する
    expect(event.error).toBe(
      'コピー先のルックアップを実行しましたが、入力された値に一致するレコードが見つかりませんでした'
    );
  });

  test.each([null, undefined, 42, { code: 'UNKNOWN' }])(
    'メッセージを持たないエラー %j でも、例外を投げずにevent.errorへ通知する',
    async (error) => {
      const event = createEvent({
        コピー先: { type: 'SINGLE_LINE_TEXT', value: 'x' },
      } as unknown as kintoneAPI.RecordData);

      await expect(
        applyError({ condition: singleCondition, event, error })
      ).resolves.toBeUndefined();

      expect(event.error).toContain('正しく取得することができませんでした');
    }
  );

  test('原因が不明な場合は、不明なエラーとして通知する', async () => {
    const event = createEvent({
      コピー先: { type: 'SINGLE_LINE_TEXT', value: 'x' },
    } as unknown as kintoneAPI.RecordData);

    await applyError({ condition: singleCondition, event, error: { code: 'UNKNOWN' } });

    expect((event.record.コピー先 as any).error).toBe('入力値に誤りがあります');
    expect(event.error).toContain('正しく取得することができませんでした');
  });
});
