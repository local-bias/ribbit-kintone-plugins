import { describe, expect, it } from 'vitest';
import { planTokenSave } from './proxy';

describe('planTokenSave', () => {
  const room = { roomId: '42', memo: '' };

  it('トークンが入力されていれば登録する', () => {
    expect(
      planTokenSave({ tokenInput: ' abc ', tokenRegistered: false, conditions: [room] })
    ).toEqual({
      ok: true,
      action: 'register',
      headers: { 'X-ChatWorkToken': 'abc' },
    });
  });

  it('未入力でも登録済みならそのまま', () => {
    expect(planTokenSave({ tokenInput: '', tokenRegistered: true, conditions: [room] })).toEqual({
      ok: true,
      action: 'keep',
    });
  });

  it('未入力・未登録でルームがあれば保存させない', () => {
    expect(planTokenSave({ tokenInput: '', tokenRegistered: false, conditions: [room] })).toEqual({
      ok: false,
      reason: 'tokenRequired',
    });
  });

  it('ルームがまだ空なら未登録でも保存できる', () => {
    expect(
      planTokenSave({
        tokenInput: '',
        tokenRegistered: false,
        conditions: [{ roomId: '', memo: '' }],
      })
    ).toEqual({ ok: true, action: 'keep' });
  });

  it('数字でないルーム ID があれば条件名を返す', () => {
    expect(
      planTokenSave({
        tokenInput: 'abc',
        tokenRegistered: true,
        conditions: [room, { roomId: 'rid12', memo: '営業部' }, { roomId: 'x', memo: '' }],
      })
    ).toEqual({ ok: false, reason: 'invalidRoom', labels: ['営業部', '#3'] });
  });
});
