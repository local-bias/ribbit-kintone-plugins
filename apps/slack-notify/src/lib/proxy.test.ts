import { describe, expect, it } from 'vitest';
import { planTokenSave } from './proxy';

describe('planTokenSave', () => {
  const channel = { channelId: 'C0123ABCD', memo: '' };

  it('Bot トークンが入力されていれば Bearer で登録する', () => {
    expect(
      planTokenSave({ tokenInput: ' xoxb-dummy ', tokenRegistered: false, conditions: [channel] })
    ).toEqual({ ok: true, action: 'register', headers: { Authorization: 'Bearer xoxb-dummy' } });
  });

  it('Bot トークン以外は受け付けない', () => {
    expect(
      planTokenSave({ tokenInput: 'xoxp-dummy', tokenRegistered: true, conditions: [channel] })
    ).toEqual({ ok: false, reason: 'invalidToken' });
  });

  it('未入力でも登録済みならそのまま、未登録なら保存させない', () => {
    expect(planTokenSave({ tokenInput: '', tokenRegistered: true, conditions: [channel] })).toEqual(
      {
        ok: true,
        action: 'keep',
      }
    );
    expect(
      planTokenSave({ tokenInput: '', tokenRegistered: false, conditions: [channel] })
    ).toEqual({
      ok: false,
      reason: 'tokenRequired',
    });
  });

  it('形の合わないチャンネル ID があれば条件名を返す', () => {
    expect(
      planTokenSave({
        tokenInput: '',
        tokenRegistered: true,
        conditions: [channel, { channelId: '#general', memo: '全体' }],
      })
    ).toEqual({ ok: false, reason: 'invalidChannel', labels: ['全体'] });
  });
});
