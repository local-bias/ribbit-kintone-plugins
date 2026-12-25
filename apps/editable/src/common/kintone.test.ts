import { describe, expect, it } from 'vitest';
import { controlField, getChangeEvents } from './kintone';

describe('editable common/kintone', () => {
  it('getChangeEvents がフィールド×イベントのイベント名一覧を返す', () => {
    expect(getChangeEvents(['a', 'b'], ['create', 'edit'])).toEqual([
      'app.record.create.change.a',
      'app.record.create.change.b',
      'app.record.edit.change.a',
      'app.record.edit.change.b',
    ]);
  });

  it('controlField が通常フィールドおよび SUBTABLE 内フィールドを操作する', () => {
    const record = {
      title: { type: 'SINGLE_LINE_TEXT', value: 'x' },
      items: {
        type: 'SUBTABLE',
        value: [
          { id: '1', value: { amount: { type: 'NUMBER', value: '10', disabled: false } } },
          { id: '2', value: { amount: { type: 'NUMBER', value: '20', disabled: false } } },
        ],
      },
    } as never;

    const topSeen: unknown[] = [];
    controlField(record, 'title', (field) => topSeen.push(field.value));
    expect(topSeen).toEqual(['x']);

    const subSeen: unknown[] = [];
    controlField(record, 'amount', (field) => subSeen.push(field.value));
    expect(subSeen).toEqual(['10', '20']);
  });
});
