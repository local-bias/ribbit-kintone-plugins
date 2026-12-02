import { describe, expect, it } from 'vitest';
import type { ResolvedOutputFieldDef } from '@/schema/plugin-config';
import { buildResponseSchema } from './schema-builder';

describe('buildResponseSchema', () => {
  it('各フィールド型を JSON Schema へ変換し、空の fieldCode を除外する', () => {
    const fields: ResolvedOutputFieldDef[] = [
      { fieldCode: 'summary', type: 'string', label: '要約', description: '3行で要約' },
      { fieldCode: 'score', type: 'number', label: 'スコア', description: '' },
      { fieldCode: 'approved', type: 'boolean', label: '', description: '' },
      { fieldCode: 'tags', type: 'array_string', label: 'タグ', description: 'タグ一覧' },
      { fieldCode: '', type: 'string', label: '無視', description: '' },
    ];

    expect(buildResponseSchema(fields)).toEqual({
      type: 'object',
      properties: {
        summary: { type: 'string', description: '3行で要約' },
        score: { type: 'number', description: 'スコア' },
        approved: { type: 'boolean', description: 'approved' },
        tags: { type: 'array', description: 'タグ一覧', items: { type: 'string' } },
      },
      required: ['summary', 'score', 'approved', 'tags'],
      additionalProperties: false,
    });
  });
});
