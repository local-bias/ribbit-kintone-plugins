import type { ModelMessage } from 'ai';
import { expect, test, vi } from 'vitest';
import { withConversationFields } from '@/lib/conversation-fields';
import { createTestCommonConfig } from '@/test/fixtures';
import { MAX_CONVERSATION_BYTES, restoreConversation, serializeConversation } from './conversation';
import { createConversationRepository } from './conversation-repository';

const common = createTestCommonConfig({
  savesConversation: true,
  conversationFieldCode: 'log',
  model: 'model-x',
});
const messages: ModelMessage[] = [
  { role: 'user', content: '依頼本文' },
  {
    role: 'assistant',
    content: [
      { type: 'text', text: '途中の回答' },
      {
        type: 'tool-call',
        toolName: 'write_asset',
        toolCallId: 'a',
        input: { code: 'privateCode', title: 'secretTitle' },
      },
      { type: 'tool-approval-request', toolCallId: 'a', approvalId: 'approval' },
    ],
  },
  {
    role: 'tool',
    content: [
      {
        type: 'tool-approval-response',
        approvalId: 'approval',
        approved: true,
        reason: 'secretReason',
      },
      {
        type: 'tool-result',
        toolCallId: 'a',
        toolName: 'write_asset',
        output: { type: 'json', value: { status: 'saved', data: 'secretOutput' } },
      },
    ],
  },
  { role: 'assistant', content: '最後の回答' },
];

test.each(['private', 'public'] as const)(
  '%sはツールの引数、結果、承認理由を保存しない',
  async (scope) => {
    const raw = await serializeConversation(messages, scope, common, 'sato');
    expect(raw).toBeTruthy();
    if (!raw) return;
    expect(raw).not.toMatch(/privateCode|secret/);
    const audit = JSON.parse(raw).turns.find((turn: { role: string }) => turn.role === 'tool');
    expect(audit).toMatchObject({
      approved: true,
      approver: 'sato',
      name: 'write_asset',
      codeLength: 11,
    });
    expect(audit.resultHash).toHaveLength(64);
    expect(audit.codeHash).toHaveLength(64);
    if (scope === 'public') {
      expect(raw).not.toMatch(/依頼本文|回答/);
      expect(restoreConversation(raw)).toEqual([]);
    } else {
      expect(restoreConversation(raw)).toEqual([
        messages[0],
        { role: 'assistant', content: '途中の回答' },
        messages.at(-1),
      ]);
    }
  }
);

test('古い依頼をまとめて削減し、最新の発言が128KiBを超えると保存しない', async () => {
  const huge: ModelMessage = { role: 'user', content: '大'.repeat(50000) };
  const raw = await serializeConversation([huge, ...messages], 'private', common, 'sato');
  expect(JSON.parse(raw ?? '{}').compaction.removed).toBe(1);
  expect(new TextEncoder().encode(raw ?? '').length).toBeLessThanOrEqual(MAX_CONVERSATION_BYTES);
  expect(await serializeConversation([...messages, huge], 'private', common, 'sato')).toBeNull();
});
test('壊れたログやsystem指示を取り込まず、メッセージの追加属性も復元しない', () => {
  expect(restoreConversation('{')).toBeNull();
  const log = (role: string) =>
    JSON.stringify({
      schemaVersion: 1,
      mode: 'private-full',
      turns: [{ role, content: 'text', providerOptions: { x: true } }],
    });
  expect(restoreConversation(log('system'))).toBeNull();
  expect(restoreConversation(log('user'))).toEqual([{ role: 'user', content: 'text' }]);
  expect(restoreConversation('x'.repeat(MAX_CONVERSATION_BYTES + 1))).toBeNull();
});

const saved = { assetId: '7', revision: '3' };
const setup = (overrides = {}, settings = {}) => {
  const fetchRecords = vi.fn(async () => ({
    records: [
      {
        $id: { value: '7' },
        $revision: { value: '3' },
        targetAppId: { value: '42' },
        targetSpaceId: { value: '0' },
        kind: { value: 'CSS' },
        scope: { value: '自分だけ' },
        作成者: { type: 'CREATOR', value: { code: 'sato' } },
        log: { type: 'MULTI_LINE_TEXT', value: 'previous chat' },
        ...overrides,
      },
    ],
  }));
  const updateRecord = vi.fn(async () => ({ revision: '4' }));
  const repo = createConversationRepository({
    common: { ...common, ...settings },
    target: { spaceId: '0', appId: '42' },
    loginUserCode: 'sato',
    fetchRecords,
    updateRecord,
  });
  return { repo, fetchRecords, updateRecord };
};

test.each([{ savesConversation: false }, { conversationFieldCode: '' }])(
  '保存オフまたは対応なしなら取得・保存しない',
  async (settings) => {
    const { repo, fetchRecords, updateRecord } = setup({}, settings);
    await repo.save(saved, messages);
    expect(await repo.load(saved)).toEqual([]);
    expect(fetchRecords).not.toHaveBeenCalled();
    expect(updateRecord).not.toHaveBeenCalled();
  }
);
test.each([
  { targetAppId: { value: '43' } },
  { targetSpaceId: { value: '1' } },
  { 作成者: { type: 'CREATOR', value: { code: 'other' } } },
  { scope: { value: '' } },
  { $revision: { value: '4' } },
  { log: undefined },
])('座標・本人・版・閲覧権を確認できなければ保存も復元もしない %j', async (record) => {
  const { repo, updateRecord } = setup(record);
  await expect(repo.load(saved)).rejects.toThrow();
  await expect(repo.save(saved, messages)).rejects.toThrow();
  await expect(repo.publicationPatch(saved)).rejects.toThrow();
  expect(updateRecord).not.toHaveBeenCalled();
});
test('公開は本文を含まない同時更新用の値を作る。保存オフで既存ログがあれば公開を止める', async () => {
  const { repo, updateRecord } = setup();
  const patch = await repo.publicationPatch(saved);
  expect(JSON.stringify(patch)).not.toContain('previous chat');
  expect(JSON.stringify(patch)).toContain('audit');
  expect(updateRecord).not.toHaveBeenCalled();
  await expect(
    setup({}, { savesConversation: false }).repo.publicationPatch(saved)
  ).rejects.toThrow();
});
test('公開ログは再開せず、コードを読み出さずに対象版のログだけを更新する', async () => {
  const { repo, fetchRecords, updateRecord } = setup({ scope: { value: '全員' } });
  await repo.save(saved, messages);
  expect(fetchRecords).toHaveBeenCalledWith(
    expect.objectContaining({ fields: expect.not.arrayContaining(['code']) })
  );
  expect(updateRecord).toHaveBeenCalledWith(
    expect.objectContaining({
      app: '99',
      id: '7',
      revision: '3',
      record: { log: { value: expect.stringContaining('audit') } },
    })
  );
  expect(await repo.load(saved)).toEqual([]);
});

test.each(['', 'other'])(
  '対応解除・変更・設定インポート後も旧ログがあれば公開しない %s',
  async (field) => {
    const reset = withConversationFields(common, createTestCommonConfig({ assetAppId: '' }));
    const imported = withConversationFields(reset, {
      ...common,
      conversationFieldCode: field,
      conversationFields: [],
    });
    const empty = { type: 'MULTI_LINE_TEXT', value: '' };
    await expect(setup({ other: empty }, imported).repo.publicationPatch(saved)).rejects.toThrow();
    await expect(
      setup({ other: empty, log: undefined }, imported).repo.publicationPatch(saved)
    ).rejects.toThrow();
    await expect(
      setup({ other: empty, log: empty }, imported).repo.publicationPatch(saved)
    ).resolves.toEqual({});
    await expect(
      setup({}, { ...imported, assetAppId: '77', conversationFieldCode: '' }).repo.publicationPatch(
        saved
      )
    ).resolves.toEqual({});
  }
);

test('別の発言で同じツールIDが使われても判断と結果を混ぜず、公開後も監査項目を保持する', async () => {
  const next: ModelMessage[] = [
    ...messages,
    { role: 'user', content: 'second' },
    messages[1] as ModelMessage,
    {
      role: 'tool',
      content: [{ type: 'tool-approval-response', approvalId: 'approval', approved: false }],
    },
  ];
  const raw = await serializeConversation(next, 'private', common, 'sato');
  const { repo } = setup({ log: { type: 'MULTI_LINE_TEXT', value: raw } });
  const patch = await repo.publicationPatch(saved);
  const value = JSON.parse(JSON.stringify(patch)).log.value;
  expect(value).not.toMatch(/依頼本文|回答|second|privateCode|secret/);
  const republished = await setup({
    log: { type: 'MULTI_LINE_TEXT', value },
  }).repo.publicationPatch(saved);
  expect(JSON.parse(JSON.parse(JSON.stringify(republished)).log.value).turns).toEqual(
    JSON.parse(value).turns
  );
  expect(JSON.parse(value)).toMatchObject({
    provider: 'openai',
    model: 'model-x',
    turns: [
      {
        name: 'write_asset',
        approved: true,
        status: 'done',
        codeHash: expect.any(String),
        resultHash: expect.any(String),
      },
      { name: 'write_asset', approved: false, status: 'denied' },
    ],
  });
});
