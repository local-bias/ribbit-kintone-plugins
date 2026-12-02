import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedOutputFieldDef } from '@/schema/plugin-config';
import { applyAIResponseToRecord, buildRecordUpdatePayload } from './record-writer';

describe('ai-output record-writer', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const outputFields: ResolvedOutputFieldDef[] = [
    { fieldCode: 'summary', type: 'string', label: '要約', description: '' },
    { fieldCode: 'score', type: 'number', label: '点数', description: '' },
    { fieldCode: 'flagCheck', type: 'boolean', label: 'チェック', description: '' },
    { fieldCode: 'flagText', type: 'boolean', label: 'フラグ', description: '' },
    { fieldCode: 'tags', type: 'array_string', label: 'タグ', description: '' },
    { fieldCode: 'missing', type: 'string', label: '存在しない', description: '' },
  ];

  const makeRecord = () => ({
    summary: { type: 'MULTI_LINE_TEXT', value: '' },
    score: { type: 'NUMBER', value: '' },
    flagCheck: { type: 'CHECK_BOX', value: [] as string[] },
    flagText: { type: 'SINGLE_LINE_TEXT', value: '' },
    tags: { type: 'MULTI_LINE_TEXT', value: '' },
  });

  it('applyAIResponseToRecord は各型を変換してレコードへ反映し、存在しないフィールドは警告のみでスキップする', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const record = makeRecord();

    applyAIResponseToRecord(
      record,
      {
        summary: '概要テキスト',
        score: 88,
        flagCheck: true,
        flagText: false,
        tags: ['重要', '確認済'],
        missing: 'ignored',
      },
      outputFields
    );

    expect(record.summary.value).toBe('概要テキスト');
    expect(record.score.value).toBe('88');
    expect(record.flagCheck.value).toEqual(['true']);
    expect(record.flagText.value).toBe('');
    expect(record.tags.value).toBe('重要\n確認済');
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it('buildRecordUpdatePayload は存在するフィールドのみ REST API 更新ペイロードを構築する', () => {
    const payload = buildRecordUpdatePayload(
      {
        summary: '完了',
        flagCheck: false,
        flagText: true,
        tags: ['A', 'B'],
        missing: 'skip',
      },
      outputFields,
      makeRecord()
    );

    expect(payload).toEqual({
      summary: { value: '完了' },
      flagCheck: { value: [] },
      flagText: { value: 'true' },
      tags: { value: 'A\nB' },
    });
  });
});
