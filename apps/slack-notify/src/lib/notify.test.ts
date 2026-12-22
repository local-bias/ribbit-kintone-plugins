import { describe, expect, it } from 'vitest';
import { getNewCondition } from '@/schema/plugin-config';
import { type NotifyContext, planMessage } from './notify';

const context: NotifyContext = {
  trigger: 'create',
  record: { 件名: { type: 'SINGLE_LINE_TEXT', value: '見積依頼' } },
  recordId: '10',
  recordUrl: 'https://x.cybozu.com/k/3/show#record=10',
  userName: '足立',
  triggerLabel: 'レコードが追加されました',
};

describe('planMessage', () => {
  it('ひな形・リンク・宛先を組み立てる', () => {
    const condition = {
      ...getNewCondition(),
      channelId: 'C0123ABCD',
      template: '{{$triggerLabel}}: {{件名}}（{{$user}}）',
      mentionUserIds: ['U0123ABC'],
    };
    expect(planMessage(condition, context)).toEqual({
      conditionId: condition.id,
      channelId: 'C0123ABCD',
      message:
        '<@U0123ABC>\nレコードが追加されました: 見積依頼（足立）\nhttps://x.cybozu.com/k/3/show#record=10',
    });
  });

  it('チャンネル ID がない・トリガー対象外・条件に合わないときは送らない', () => {
    const base = { ...getNewCondition(), channelId: 'C0123ABCD' };
    expect(planMessage({ ...base, channelId: '' }, context)).toBeNull();
    expect(planMessage(base, { ...context, trigger: 'edit' })).toBeNull();
    expect(
      planMessage(
        {
          ...base,
          conditions: [{ id: 'c', fieldCode: '件名', operator: 'equals', value: '別件' }],
        },
        context
      )
    ).toBeNull();
  });

  it('本文にリンクを書いた場合は重ねて付けない', () => {
    const condition = {
      ...getNewCondition(),
      channelId: 'C0123ABCD',
      template: '詳細: {{$recordUrl}}',
    };
    expect(planMessage(condition, context)?.message).toBe(
      '詳細: https://x.cybozu.com/k/3/show#record=10'
    );
  });
});
