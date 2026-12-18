import { describe, expect, it } from 'vitest';
import {
  parseTemplatePayload,
  serializeTemplatePayload,
  type TemplatePayloadV1,
} from './template-payload';

describe('template-payload', () => {
  it('標準 V1 ペイロードをシリアライズ＆パースで往復できる', () => {
    const original: TemplatePayloadV1 = {
      version: 1,
      scope: 'specific',
      fieldCodes: ['title', 'tags'],
      fields: {
        title: { type: 'SINGLE_LINE_TEXT', value: '定例MTG' },
        tags: { type: 'CHECK_BOX', value: ['社内', '重要'] },
      },
    };
    const serialized = serializeTemplatePayload(original);
    const parsed = parseTemplatePayload(serialized);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload).toEqual(original);
    }
  });

  it('手入力された簡易マップ形式をフォールバックで読み取れる', () => {
    const raw = JSON.stringify({
      title: 'デフォルト件名',
      amount: { value: '10000' },
      tags: ['A', 'B'],
    });
    const parsed = parseTemplatePayload(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.version).toBe(1);
      expect(parsed.payload.scope).toBe('all');
      expect(parsed.payload.fields.title).toEqual({ value: 'デフォルト件名' });
      expect(parsed.payload.fields.amount).toEqual({ type: undefined, value: '10000' });
      expect(parsed.payload.fields.tags).toEqual({ value: ['A', 'B'] });
    }
  });

  it('プロトタイプ汚染に使われ得る危険なキーを除外する', () => {
    const raw =
      '{"__proto__":{"value":"evil"},"constructor":{"value":"evil"},"prototype":{"value":"evil"},"title":{"value":"ok"}}';
    const parsed = parseTemplatePayload(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(Object.keys(parsed.payload.fields)).toEqual(['title']);
      expect(Object.hasOwn(parsed.payload.fields, 'constructor')).toBe(false);
    }
  });

  it('空文字・不正JSON・配列JSONでエラーを返す', () => {
    expect(parseTemplatePayload('   ')).toMatchObject({ ok: false, reason: 'empty' });
    expect(parseTemplatePayload('{ broken json')).toMatchObject({
      ok: false,
      reason: 'invalid-json',
    });
    expect(parseTemplatePayload('["not-an-object"]')).toMatchObject({
      ok: false,
      reason: 'invalid-schema',
    });
  });
});
