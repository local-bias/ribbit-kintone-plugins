import { describe, expect, it } from 'vitest';
import { renderNotifyBody } from './notify';
import { planProxyTokenSave } from './proxy-plan';
import { DEFAULT_NOTIFY_TEMPLATE, type NotifyRuleBase } from './schema';

const baseRule: NotifyRuleBase = {
  id: 'rule-1',
  memo: '',
  triggers: { create: true, edit: false, status: false },
  statusTo: [],
  conditions: [],
  conditionJoin: 'and',
  template: DEFAULT_NOTIFY_TEMPLATE,
  includeRecordLink: true,
};

describe('renderNotifyBody', () => {
  const context = {
    trigger: 'create' as const,
    record: { title: { type: 'SINGLE_LINE_TEXT', value: 'テスト案件' } },
    recordId: '12',
    recordUrl: 'https://example.cybozu.com/k/1/show#record=12',
    userName: '山田',
    triggerLabel: 'レコード追加',
  };

  it('一致する条件なら変数展開してレコード URL を重複なく付与する', () => {
    const body = renderNotifyBody(
      { ...baseRule, template: '{{$triggerLabel}}: {{title}}' },
      context
    );
    expect(body).toBe(`レコード追加: テスト案件\n${context.recordUrl}`);

    const withUrlAlready = renderNotifyBody(
      { ...baseRule, template: '{{title}}\n{{$recordUrl}}' },
      context
    );
    expect(withUrlAlready).toBe(`テスト案件\n${context.recordUrl}`);
  });

  it('トリガー不一致・条件不一致・空本文なら null を返す', () => {
    expect(
      renderNotifyBody(
        { ...baseRule, triggers: { create: false, edit: true, status: false } },
        context
      )
    ).toBeNull();
    expect(
      renderNotifyBody(
        {
          ...baseRule,
          conditions: [{ id: 'c1', fieldCode: 'title', operator: 'equals', value: '別件' }],
        },
        context
      )
    ).toBeNull();
    expect(
      renderNotifyBody({ ...baseRule, template: '   ', includeRecordLink: false }, context)
    ).toBeNull();
  });
});

describe('planProxyTokenSave', () => {
  const isValidTarget = (target: string) => /^\d+$/.test(target.trim());
  const isValidToken = (token: string) => token.startsWith('xoxb-');

  it('不正な宛先を memo または #index で報告する', () => {
    const plan = planProxyTokenSave({
      tokenInput: '',
      tokenRegistered: true,
      conditions: [
        { roomId: '123', memo: 'ok' },
        { roomId: 'bad', memo: '' },
        { roomId: 'also-bad', memo: '営業部屋' },
      ],
      getTarget: (c) => c.roomId,
      isValidTarget,
      buildHeaders: (token) => ({ 'X-Token': token }),
    });
    expect(plan).toEqual({ ok: false, reason: 'invalidTarget', labels: ['#2', '営業部屋'] });
  });

  it('トークン検証・登録・未登録時必須・keep を正しく判定する', () => {
    expect(
      planProxyTokenSave({
        tokenInput: 'invalid',
        tokenRegistered: false,
        conditions: [{ roomId: '123', memo: '' }],
        getTarget: (c) => c.roomId,
        isValidTarget,
        isValidToken,
        buildHeaders: (token) => ({ Authorization: `Bearer ${token}` }),
      })
    ).toEqual({ ok: false, reason: 'invalidToken' });

    expect(
      planProxyTokenSave({
        tokenInput: ' xoxb-123 ',
        tokenRegistered: false,
        conditions: [{ roomId: '123', memo: '' }],
        getTarget: (c) => c.roomId,
        isValidTarget,
        isValidToken,
        buildHeaders: (token) => ({ Authorization: `Bearer ${token}` }),
      })
    ).toEqual({
      ok: true,
      action: 'register',
      headers: { Authorization: 'Bearer xoxb-123' },
    });

    expect(
      planProxyTokenSave({
        tokenInput: '',
        tokenRegistered: false,
        conditions: [{ roomId: '123', memo: '' }],
        getTarget: (c) => c.roomId,
        isValidTarget,
        buildHeaders: (token) => ({ 'X-Token': token }),
      })
    ).toEqual({ ok: false, reason: 'tokenRequired' });

    expect(
      planProxyTokenSave({
        tokenInput: '',
        tokenRegistered: true,
        conditions: [{ roomId: '123', memo: '' }],
        getTarget: (c) => c.roomId,
        isValidTarget,
        buildHeaders: (token) => ({ 'X-Token': token }),
      })
    ).toEqual({ ok: true, action: 'keep' });
  });
});
