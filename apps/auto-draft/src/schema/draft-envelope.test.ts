import { describe, expect, it } from 'vitest';
import {
  DRAFT_ENVELOPE_VERSION,
  type DraftEnvelope,
  DraftEnvelopeV1Schema,
} from './draft-envelope';

describe('draft-envelope schema', () => {
  const validEnvelope: DraftEnvelope = {
    version: DRAFT_ENVELOPE_VERSION,
    key: 'draft:v1::10:alice:edit:42',
    appId: '10',
    guestSpaceId: '',
    userCode: 'alice',
    mode: 'edit',
    targetKey: '42',
    recordId: '42',
    baseRevision: '5',
    savedAt: 1_700_000_000_000,
    snapshotHash: 'abc123',
    titlePreview: '見積依頼書',
    changedFieldCodes: ['title', 'body'],
    fields: {
      title: { type: 'SINGLE_LINE_TEXT', value: '見積依頼書' },
      body: { type: 'MULTI_LINE_TEXT', value: '本文テキスト' },
    },
  };

  it('正常な下書きエンベロープを検証できる', () => {
    const result = DraftEnvelopeV1Schema.safeParse(validEnvelope);
    expect(result.success).toBe(true);
  });

  it('userCode が空のエンベロープを拒否する', () => {
    const result = DraftEnvelopeV1Schema.safeParse({
      ...validEnvelope,
      userCode: '',
    });
    expect(result.success).toBe(false);
  });

  it('バージョン不一致のエンベロープを拒否する', () => {
    const result = DraftEnvelopeV1Schema.safeParse({
      ...validEnvelope,
      version: 2,
    });
    expect(result.success).toBe(false);
  });

  it('fields 内のエントリに type が欠けている場合は拒否する', () => {
    const result = DraftEnvelopeV1Schema.safeParse({
      ...validEnvelope,
      fields: {
        title: { value: 'missing type' },
      },
    });
    expect(result.success).toBe(false);
  });
});
