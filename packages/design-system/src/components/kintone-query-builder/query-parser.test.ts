import { describe, expect, it } from 'vitest';
import {
  buildKintoneQuery,
  getNewQueryCondition,
  getNewQueryGroup,
  parseKintoneQuery,
} from './query-parser';

describe('kintone-query-builder query-parser', () => {
  it('単純な条件クエリを往復変換できる', () => {
    const query = 'ステータス = "進行中" and 担当 in ("alice", LOGINUSER())';
    const parsed = parseKintoneQuery(query);
    expect(parsed).not.toBeNull();
    expect(parsed?.groups).toHaveLength(1);
    expect(parsed?.groups[0]?.conditions).toHaveLength(2);
    expect(buildKintoneQuery(parsed!)).toBe(query);
  });

  it('order by を含むクエリは null を返す（raw モードフォールバック用）', () => {
    expect(parseKintoneQuery('ステータス = "完了" order by 更新日時 desc')).toBeNull();
  });

  it('複数グループを括弧付きで組み立てる', () => {
    const g1 = {
      ...getNewQueryGroup(),
      conditions: [
        { ...getNewQueryCondition(), fieldCode: 'a', operator: '=' as const, value: '1' },
        { ...getNewQueryCondition(), fieldCode: 'b', operator: '=' as const, value: '2' },
      ],
      innerJoin: 'and' as const,
    };
    const g2 = {
      ...getNewQueryGroup('or'),
      conditions: [
        { ...getNewQueryCondition(), fieldCode: 'c', operator: 'is' as const, value: 'empty' },
      ],
    };
    expect(buildKintoneQuery({ groups: [g1, g2] })).toBe('(a = 1 and b = 2) or c is empty');
  });
});
