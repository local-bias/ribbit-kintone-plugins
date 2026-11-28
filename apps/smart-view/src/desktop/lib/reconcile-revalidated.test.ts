import { describe, expect, test } from 'vitest';
import { reconcileRevalidated } from './reconcile-revalidated';

type Item = { id: string; value: string };

const item = (id: string, value = `v${id}`): Item => ({ id, value });
const getId = (target: Item) => target.id;

describe('reconcileRevalidated', () => {
  test('再検証中に一覧が変わっていなければ、再検証の結果をそのまま使う', () => {
    const base = [item('1'), item('2')];
    const revalidated = [item('1', 'server'), item('3')];

    expect(reconcileRevalidated({ base, current: base, revalidated, getId })).toEqual(revalidated);
  });

  test('再検証中に編集した行は、再検証の結果の古い値で上書きしない', () => {
    const base = [item('1'), item('2')];
    const edited = item('1', 'edited');
    const current = [edited, base[1] as Item];
    // 差分の取得が編集より前だったため、結果には編集前の値が入っている
    const revalidated = [item('1', 'before-edit'), item('2', 'server')];

    const result = reconcileRevalidated({ base, current, revalidated, getId });

    expect(result[0]).toBe(edited);
    // 編集していない行は、他のユーザーによる更新を反映する
    expect(result[1]).toEqual(item('2', 'server'));
  });

  test('再検証中に削除した行は、再検証の結果に含まれていても復活させない', () => {
    const base = [item('1'), item('2')];
    const current = [base[1] as Item];
    const revalidated = [item('1'), item('2')];

    expect(reconcileRevalidated({ base, current, revalidated, getId }).map(getId)).toEqual(['2']);
  });

  test('再検証中に新規追加した行は先頭に残し、他のユーザーが追加した行も反映する', () => {
    const base = [item('1')];
    const created = item('9');
    const current = [created, base[0] as Item];
    const revalidated = [item('1'), item('5')];

    expect(reconcileRevalidated({ base, current, revalidated, getId }).map(getId)).toEqual([
      '9',
      '1',
      '5',
    ]);
  });

  test('新規追加した行が再検証の結果にも含まれる場合は、重複させない', () => {
    const base = [item('1')];
    const created = item('9', 'local');
    const current = [created, base[0] as Item];
    const revalidated = [item('1'), item('9', 'server')];

    const result = reconcileRevalidated({ base, current, revalidated, getId });

    expect(result.map(getId)).toEqual(['1', '9']);
    expect(result[1]).toBe(created);
  });

  test('サーバーで削除された行は、再検証中に編集していても除外する', () => {
    const base = [item('1'), item('2')];
    const current = [item('1', 'edited'), base[1] as Item];
    const revalidated = [item('2')];

    expect(reconcileRevalidated({ base, current, revalidated, getId }).map(getId)).toEqual(['2']);
  });
});
